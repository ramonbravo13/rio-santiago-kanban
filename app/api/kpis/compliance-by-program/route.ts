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

    const programs = await prisma.program.findMany({
      include: {
        tasks: {
          select: {
            id: true,
            status: true,
            dueDate: true,
            progressPercentage: true,
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    });

    const now = new Date();
    let globalTotalTasks = 0;
    let globalCompletedTasks = 0;

    const programDetails = programs.map((program) => {
      const tasks = program.tasks;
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

      globalTotalTasks += totalTasks;
      globalCompletedTasks += completedTasks;

      return {
        programId: program.id,
        programName: program.name,
        status: program.status,
        totalTasks,
        completedTasks,
        inProgressTasks,
        pendingTasks,
        overdueTasks,
        completionRate,
        averageProgress,
      };
    });

    // Ordenar: primero los que tienen tareas, luego por tasa de cumplimiento descendente
    programDetails.sort((a, b) => {
      if ((a.totalTasks > 0) !== (b.totalTasks > 0)) {
        return a.totalTasks > 0 ? -1 : 1;
      }
      if (b.completionRate !== a.completionRate) {
        return b.completionRate - a.completionRate;
      }
      return b.totalTasks - a.totalTasks;
    });

    const overallCompletionRate =
      globalTotalTasks > 0 ? (globalCompletedTasks / globalTotalTasks) * 100 : 0;

    return NextResponse.json({
      overallCompletionRate,
      totalPrograms: programs.length,
      totalTasks: globalTotalTasks,
      completedTasks: globalCompletedTasks,
      programs: programDetails,
    });
  } catch (error) {
    console.error('Error obteniendo detalle de cumplimiento por flujo:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
