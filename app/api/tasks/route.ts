
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { createAuditLog } from '@/lib/audit';
import { sendTaskAssignedEmail } from '@/lib/email';
import { canManageTasks } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const programId = searchParams.get('programId');
    const status = searchParams.get('status');
    const assigneeId = searchParams.get('assigneeId');
    const isArchived = searchParams.get('isArchived');

    const andConditions: any[] = [
      { archived: isArchived === 'true' ? true : false },
    ];

    // Filtros según el rol
    if (session.user.role === 'COLABORADOR') {
      // Los colaboradores ven SOLO las tareas donde ellos son asignados
      andConditions.push({
        assignees: {
          some: {
            userId: session.user.id
          }
        }
      });
    } else if (session.user.role === 'COORDINADOR') {
      // Los coordinadores ven tareas donde están asignados O que ellos crearon
      andConditions.push({
        OR: [
          {
            assignees: {
              some: {
                userId: session.user.id
              }
            }
          },
          {
            creatorId: session.user.id
          }
        ]
      });
    }

    // Aplicar filtros adicionales
    if (programId) {
      andConditions.push({ programId });
    }

    if (status) {
      andConditions.push({ status });
    }

    if (assigneeId) {
      andConditions.push({
        assignees: {
          some: {
            userId: assigneeId
          }
        }
      });
    }

    const whereClause: any = { AND: andConditions };

    const tasks = await prisma.task.findMany({
      where: whereClause,
      include: {
        assignees: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              }
            }
          }
        },
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          }
        },
        program: {
          select: {
            id: true,
            name: true,
            status: true,
          }
        },
        comments: {
          include: {
            author: {
              select: {
                id: true,
                name: true,
                email: true,
              }
            }
          },
          orderBy: {
            createdAt: 'desc'
          }
        },
        files: {
          include: {
            uploadedBy: {
              select: {
                id: true,
                name: true,
                email: true,
              }
            }
          },
          orderBy: {
            createdAt: 'desc'
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    const formattedTasks = tasks.map(task => {
      let parsedLinks = [];
      if (task.links) {
        try {
          parsedLinks = JSON.parse(task.links as string);
        } catch (e) {
          console.error(`Error parsing links for task ${task.id}:`, e);
          parsedLinks = [];
        }
      }
      return {
        ...task,
        links: parsedLinks
      };
    });

    return NextResponse.json(formattedTasks);
  } catch (error) {
    console.error('Error obteniendo tareas:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user || !canManageTasks(session.user.role)) {
      return NextResponse.json(
        { error: 'Acceso denegado' },
        { status: 403 }
      );
    }

    const { 
      name, 
      description, 
      assigneeIds, 
      leaderIds,
      programId, 
      dueDate, 
      expectedDeliverables,
      links,
      status = 'TODO'
    } = await request.json();

    if (!name || !programId) {
      return NextResponse.json(
        { error: 'Faltan datos requeridos' },
        { status: 400 }
      );
    }

    // Obtener el número consecutivo más alto para este programa
    const lastTask = await prisma.task.findFirst({
      where: { programId },
      orderBy: { sequenceNumber: 'desc' },
      select: { sequenceNumber: true }
    });
    
    const nextSequenceNumber = (lastTask?.sequenceNumber || 0) + 1;

    const task = await prisma.task.create({
      data: {
        name,
        description,
        creatorId: session.user.id,
        programId,
        dueDate: dueDate ? new Date(dueDate) : null,
        expectedDeliverables,
        links: Array.isArray(links) && links.length > 0 ? JSON.stringify(links) : null,
        status: status as any,
        sequenceNumber: nextSequenceNumber,
      },
      include: {
        assignees: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              }
            }
          }
        },
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          }
        },
        program: {
          select: {
            id: true,
            name: true,
            status: true,
          }
        }
      }
    });

    // Crear asignaciones si hay assigneeIds
    if (assigneeIds && Array.isArray(assigneeIds) && assigneeIds.length > 0) {
      const leaders = Array.isArray(leaderIds) ? leaderIds : [];
      await Promise.all(
        assigneeIds.map((assigneeId: string) =>
          prisma.taskAssignee.create({
            data: {
              taskId: task.id,
              userId: assigneeId,
              isLeader: leaders.includes(assigneeId),
            },
          })
        )
      );
    }

    // Obtener la tarea actualizada con los asignados
    const taskWithAssignees = await prisma.task.findUnique({
      where: { id: task.id },
      include: {
        assignees: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              }
            }
          }
        },
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          }
        },
        program: {
          select: {
            id: true,
            name: true,
            status: true,
          }
        }
      }
    });

    await createAuditLog({
      action: 'CREATE',
      entity: 'Task',
      entityId: task.id,
      newValues: { name, description, assigneeIds, programId, dueDate, expectedDeliverables, links, status },
      userId: session.user.id,
      ipAddress: request.ip || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
    });

    const formattedTask = {
      ...taskWithAssignees,
      links: []
    };
    
    if (taskWithAssignees?.links) {
      try {
        formattedTask.links = JSON.parse(taskWithAssignees.links);
      } catch (e) {
        console.error(`Error parsing links for new task ${task.id}:`, e);
      }
    }

      // --- Envío de notificación por correo en segundo plano ---
      if (taskWithAssignees?.assignees && taskWithAssignees.assignees.length > 0) {
        // Aprovechar Promise.allSettled para que no se bloquee ni aborte si falla un solo email
        await Promise.allSettled(
          taskWithAssignees.assignees.map(a => {
            if (a.user.email) {
              return sendTaskAssignedEmail(a.user.email, {
                id: taskWithAssignees.id,
                name: taskWithAssignees.name,
                description: taskWithAssignees.description || '',
                dueDate: taskWithAssignees.dueDate
              });
            }
            return Promise.resolve();
          })
        ).catch(console.error);
      }

    return NextResponse.json(formattedTask, { status: 201 });
  } catch (error) {
    console.error('Error creando tarea:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
