import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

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

    const users = await prisma.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        assignedTasks: {
          include: {
            task: {
              select: {
                id: true,
                status: true,
                dueDate: true,
                progressPercentage: true,
              }
            }
          }
        },
        _count: {
          select: {
            comments: true,
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    });

    const now = new Date();

    const userProgress = users.map((user) => {
      const tasks = user.assignedTasks.map((assignment) => assignment.task);
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter((t) => t.status === 'DONE').length;
      const inProgressTasks = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
      const pendingTasks = tasks.filter((t) => t.status === 'TODO').length;
      const overdueTasks = tasks.filter(
        (t) => t.status !== 'DONE' && t.dueDate && now > new Date(t.dueDate)
      ).length;

      const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
      const totalProgress = tasks.reduce((sum, t) => {
        const effectiveProgress = t.status === 'DONE' ? 100 : (t.progressPercentage || 0);
        return sum + effectiveProgress;
      }, 0);
      const averageProgress = totalTasks > 0 ? totalProgress / totalTasks : 0;

      return {
        userId: user.id,
        userName: user.name || user.email,
        email: user.email,
        role: user.role,
        totalTasks,
        completedTasks,
        inProgressTasks,
        pendingTasks,
        overdueTasks,
        completionRate,
        averageProgress,
        commentsCount: user._count.comments,
      };
    });

    // Ordenar: primero usuarios con tareas asignadas, luego por porcentaje de avance descendente
    userProgress.sort((a, b) => {
      if ((a.totalTasks > 0) !== (b.totalTasks > 0)) {
        return a.totalTasks > 0 ? -1 : 1;
      }
      if (b.averageProgress !== a.averageProgress) {
        return b.averageProgress - a.averageProgress;
      }
      if (b.completedTasks !== a.completedTasks) {
        return b.completedTasks - a.completedTasks;
      }
      return a.userName.localeCompare(b.userName);
    });

    const usersWithTasks = userProgress.filter((u) => u.totalTasks > 0);
    const overallAverageProgress =
      usersWithTasks.length > 0
        ? usersWithTasks.reduce((sum, u) => sum + u.averageProgress, 0) / usersWithTasks.length
        : 0;

    return NextResponse.json({
      totalUsers: userProgress.length,
      usersWithTasks: usersWithTasks.length,
      overallAverageProgress,
      users: userProgress,
    });
  } catch (error) {
    console.error('Error obteniendo avance por usuario:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
