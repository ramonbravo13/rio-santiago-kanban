
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { createAuditLog } from '@/lib/audit';
import { canManagePrograms } from '@/lib/roles';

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

    let programs;

    if (canManagePrograms(session.user.role)) {
      // Admin y Coordinador pueden ver todos los flujos de trabajo
      programs = await prisma.program.findMany({
        include: {
          userAssignments: {
            select: {
              userId: true,
            }
          },
          _count: {
            select: {
              tasks: true,
              userAssignments: true,
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      });
    } else {
      // Colaboradores solo ven programas asignados
      programs = await prisma.program.findMany({
        where: {
          OR: [
            {
              userAssignments: {
                some: {
                  userId: session.user.id
                }
              }
            },
            {
              tasks: {
                some: {
                  assignees: {
                    some: {
                      userId: session.user.id
                    }
                  }
                }
              }
            }
          ]
        },
        include: {
          _count: {
            select: {
              tasks: true,
              userAssignments: true,
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      });
    }

    return NextResponse.json(programs);
  } catch (error) {
    console.error('Error obteniendo programas:', error);
    if (error instanceof Error) {
      console.error('Stack trace:', error.stack);
    }
    return NextResponse.json(
      { error: 'Error interno del servidor', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user || !canManagePrograms(session.user.role)) {
      return NextResponse.json(
        { error: 'Acceso denegado' },
        { status: 403 }
      );
    }

    const { name, description, generalObjective, startDate, endDate, status } = await request.json();

    if (!name || !generalObjective || !startDate || !endDate) {
      return NextResponse.json(
        { error: 'Faltan datos requeridos' },
        { status: 400 }
      );
    }

    const program = await prisma.program.create({
      data: {
        name,
        description,
        generalObjective,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        status: status || 'ACTIVO',
        userAssignments: {
          create: {
            userId: session.user.id,
          }
        }
      },
      include: {
        userAssignments: {
          select: {
            userId: true,
          }
        },
        _count: {
          select: {
            tasks: true,
            userAssignments: true,
          }
        }
      }
    });

    await createAuditLog({
      action: 'CREATE',
      entity: 'Program',
      entityId: program.id,
      newValues: { name, description, generalObjective, startDate, endDate, status },
      userId: session.user.id,
      ipAddress: request.ip || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
    });

    return NextResponse.json(program, { status: 201 });
  } catch (error) {
    console.error('Error creando programa:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
