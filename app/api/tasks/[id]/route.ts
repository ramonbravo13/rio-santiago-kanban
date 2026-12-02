
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { createAuditLog } from '@/lib/audit';
import { sendTaskAssignedEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      );
    }

    const taskId = params.id;
    const updates = await request.json();

    // Verificar que la tarea existe
    const existingTask = await prisma.task.findUnique({
      where: { id: taskId },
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
        program: {
          select: {
            id: true,
            name: true,
            status: true,
          }
        }
      }
    });

    if (!existingTask) {
      return NextResponse.json(
        { error: 'Tarea no encontrada' },
        { status: 404 }
      );
    }

    // Verificar permisos
    const isAdmin = session.user.role === 'ADMIN';
    const isCoordinator = session.user.role === 'COORDINADOR';
    const isCreator = existingTask.creatorId === session.user.id;
    const isAssignee = existingTask.assignees?.some((assignee: any) => assignee.userId === session.user.id);
    const canManageAssignment = isAdmin || (isCoordinator && isCreator);

    // Admin, asignado o coordinador creador pueden editar
    if (!isAdmin && !isAssignee && !(isCoordinator && isCreator)) {
      return NextResponse.json(
        { error: 'Sin permisos para editar esta tarea' },
        { status: 403 }
      );
    }

    // Extraer assigneeIds, leaderIds y links para manejarlos por separado
    const { assigneeIds, leaderIds, links, ...taskData } = updates;

    if (links !== undefined) {
      taskData.links = Array.isArray(links) && links.length > 0 ? JSON.stringify(links) : null;
    }

    // Admin edita todo; Coordinador creador edita todo excepto archivar; asignados editan todo excepto programId/assignees/archived
    let allowedUpdates = { ...taskData };
    if (!canManageAssignment) {
      delete allowedUpdates.programId;
    }
    if (!isAdmin) {
      delete allowedUpdates.archived;
    }

    // Manejar actualización de assignees para admin o coordinador creador
    let updatedTask: any;
    if (canManageAssignment && assigneeIds !== undefined) {
      // Usar transacción para actualizar tarea y assignees
      updatedTask = await prisma.$transaction(async (tx: any) => {
        // Primero actualizar la tarea
        const task = await tx.task.update({
          where: { id: taskId },
          data: {
            ...allowedUpdates,
            ...(allowedUpdates.dueDate && { dueDate: new Date(allowedUpdates.dueDate) }),
          },
        });

        // Eliminar assignees actuales
        await tx.taskAssignee.deleteMany({
          where: { taskId: taskId },
        });

        // Crear nuevos assignees si hay alguno
        if (assigneeIds && assigneeIds.length > 0) {
          const leaders = Array.isArray(leaderIds) ? leaderIds : [];
          await tx.taskAssignee.createMany({
            data: assigneeIds.map((userId: string) => ({
              taskId: taskId,
              userId: userId,
              isLeader: leaders.includes(userId),
            })),
          });
        }

        // Retornar la tarea actualizada con las relaciones
        return await tx.task.findUnique({
          where: { id: taskId },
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
      });
    } else {
      // Actualización simple sin cambios de assignees
      updatedTask = await prisma.task.update({
        where: { id: taskId },
        data: {
          ...allowedUpdates,
          ...(allowedUpdates.dueDate && { dueDate: new Date(allowedUpdates.dueDate) }),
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
    }

    await createAuditLog({
      action: 'UPDATE',
      entity: 'Task',
      entityId: taskId,
      oldValues: existingTask,
      newValues: allowedUpdates,
      userId: session.user.id,
      ipAddress: request.ip || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
    });

    const formattedTask = {
      ...updatedTask,
      links: [] as any[]
    };

    if (updatedTask.links) {
      try {
        formattedTask.links = JSON.parse(updatedTask.links);
      } catch (e) {
        console.error(`Error parsing links for task ${taskId}:`, e);
      }
    }

    // --- Notificaciones por correo para NUEVOS asignados ---
    if (canManageAssignment && assigneeIds !== undefined && updatedTask?.assignees) {
      const oldAssigneeIds = new Set(existingTask.assignees.map((a: any) => a.userId));
      
      const newlyAssignedUsers = updatedTask.assignees
        .filter((a: any) => !oldAssigneeIds.has(a.userId) && a.user?.email)
        .map((a: any) => a.user);
        
      if (newlyAssignedUsers.length > 0) {
        await Promise.allSettled(
          newlyAssignedUsers.map((user: any) => 
            sendTaskAssignedEmail(user.email, {
              id: updatedTask.id,
              name: updatedTask.name,
              description: updatedTask.description || '',
              dueDate: updatedTask.dueDate
            })
          )
        ).catch(console.error);
      }
    }

    return NextResponse.json(formattedTask);
  } catch (error) {
    console.error('Error actualizando tarea:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'COORDINADOR')) {
      return NextResponse.json(
        { error: 'Acceso denegado' },
        { status: 403 }
      );
    }

    const taskId = params.id;

    const existingTask = await prisma.task.findUnique({
      where: { id: taskId }
    });

    if (!existingTask) {
      return NextResponse.json(
        { error: 'Tarea no encontrada' },
        { status: 404 }
      );
    }

    // Un coordinador solo puede eliminar tareas que él mismo creó
    if (session.user.role === 'COORDINADOR' && existingTask.creatorId !== session.user.id) {
      return NextResponse.json(
        { error: 'Solo puedes eliminar tareas creadas por ti' },
        { status: 403 }
      );
    }

    await prisma.task.delete({
      where: { id: taskId }
    });

    await createAuditLog({
      action: 'DELETE',
      entity: 'Task',
      entityId: taskId,
      oldValues: existingTask,
      userId: session.user.id,
      ipAddress: request.ip || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
    });

    return NextResponse.json({ message: 'Tarea eliminada exitosamente' });
  } catch (error) {
    console.error('Error eliminando tarea:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
