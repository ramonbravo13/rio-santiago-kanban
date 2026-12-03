'use client';

import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  BarChart3,
  CheckCircle,
  Clock,
  Users,
  FolderOpen,
  TrendingUp,
  AlertTriangle,
  FileText,
  ChevronRight,
  Search,
  Loader2,
  MessageCircle,
} from 'lucide-react';
import { KPIData } from '@/lib/types';
import { canManagePrograms, getRoleBadgeVariant, getRoleLabel } from '@/lib/roles';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import toast from 'react-hot-toast';

interface ProgramComplianceItem {
  programId: string;
  programName: string;
  status: 'ACTIVO' | 'CERRADO' | 'CANCELADO';
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completionRate: number;
  averageProgress: number;
}

interface ComplianceByProgramResponse {
  overallCompletionRate: number;
  totalPrograms: number;
  totalTasks: number;
  completedTasks: number;
  programs: ProgramComplianceItem[];
}

interface UserProgressItem {
  userId: string;
  userName: string;
  email: string;
  role: string;
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completionRate: number;
  averageProgress: number;
  commentsCount: number;
}

interface ProgressByUserResponse {
  totalUsers: number;
  usersWithTasks: number;
  overallAverageProgress: number;
  users: UserProgressItem[];
}

function getProgressBarColor(percentage: number): string {
  if (percentage >= 80) return 'bg-green-500';
  if (percentage >= 50) return 'bg-blue-500';
  if (percentage >= 25) return 'bg-amber-500';
  return 'bg-red-500';
}

function getProgressTextColor(percentage: number): string {
  if (percentage >= 80) return 'text-green-700';
  if (percentage >= 50) return 'text-blue-700';
  if (percentage >= 25) return 'text-amber-700';
  return 'text-red-700';
}

function getProgramStatusBadge(status: string) {
  switch (status) {
    case 'ACTIVO':
      return { label: 'Activo', className: 'bg-green-100 text-green-800 border-green-200' };
    case 'CERRADO':
      return { label: 'Cerrado', className: 'bg-blue-100 text-blue-800 border-blue-200' };
    case 'CANCELADO':
      return { label: 'Cancelado', className: 'bg-red-100 text-red-800 border-red-200' };
    default:
      return { label: status, className: 'bg-gray-100 text-gray-800 border-gray-200' };
  }
}

export function DashboardContent() {
  const { data: session } = useSession();
  const [kpis, setKpis] = useState<KPIData | null>(null);
  const [loading, setLoading] = useState(true);

  // Modal: Cumplimiento por flujo de trabajo
  const [complianceModalOpen, setComplianceModalOpen] = useState(false);
  const [complianceLoading, setComplianceLoading] = useState(false);
  const [complianceData, setComplianceData] = useState<ComplianceByProgramResponse | null>(null);
  const [programSearch, setProgramSearch] = useState('');

  // Modal: Porcentaje de avance por usuario
  const [userProgressModalOpen, setUserProgressModalOpen] = useState(false);
  const [userProgressLoading, setUserProgressLoading] = useState(false);
  const [userProgressData, setUserProgressData] = useState<ProgressByUserResponse | null>(null);
  const [userSearch, setUserSearch] = useState('');

  useEffect(() => {
    fetchKPIs();
  }, []);

  const fetchKPIs = async () => {
    try {
      const response = await fetch('/api/kpis/overall');
      if (response.ok) {
        const data = await response.json();
        setKpis(data);
      }
    } catch (error) {
      console.error('Error fetching KPIs:', error);
    } finally {
      setLoading(false);
    }
  };

  const openComplianceModal = async () => {
    setComplianceModalOpen(true);
    setProgramSearch('');
    setComplianceLoading(true);
    try {
      const response = await fetch('/api/kpis/compliance-by-program');
      if (response.ok) {
        const data = await response.json();
        setComplianceData(data);
      } else {
        toast.error('Error al cargar el cumplimiento por flujo de trabajo');
      }
    } catch (error) {
      console.error('Error fetching compliance by program:', error);
      toast.error('Error de conexión al cargar el detalle');
    } finally {
      setComplianceLoading(false);
    }
  };

  const openUserProgressModal = async () => {
    setUserProgressModalOpen(true);
    setUserSearch('');
    setUserProgressLoading(true);
    try {
      const response = await fetch('/api/kpis/progress-by-user');
      if (response.ok) {
        const data = await response.json();
        setUserProgressData(data);
      } else {
        toast.error('Error al cargar el avance por usuario');
      }
    } catch (error) {
      console.error('Error fetching progress by user:', error);
      toast.error('Error de conexión al cargar el detalle');
    } finally {
      setUserProgressLoading(false);
    }
  };

  const kpiCards = [
    {
      title: 'Total de Tareas',
      value: kpis?.totalTasks || 0,
      icon: FileText,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
      onClick: undefined,
      actionHint: undefined,
      hoverClass: '',
    },
    {
      title: 'Tareas Completadas',
      value: kpis?.completedTasks || 0,
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
      onClick: undefined,
      actionHint: undefined,
      hoverClass: '',
    },
    {
      title: 'Tasa de Cumplimiento',
      value: `${kpis?.completionRate?.toFixed(1) || 0}%`,
      icon: TrendingUp,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
      onClick: openComplianceModal,
      actionHint: 'Ver detalle por flujo de trabajo',
      hoverClass: 'cursor-pointer hover:border-purple-300 hover:bg-purple-50/20',
    },
    {
      title: 'Entregables Subidos',
      value: kpis?.deliverablesUploaded || 0,
      icon: BarChart3,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50',
      onClick: undefined,
      actionHint: undefined,
      hoverClass: '',
    },
    {
      title: 'Tareas en Retraso',
      value: kpis?.tasksInDelay || 0,
      icon: AlertTriangle,
      color: 'text-red-600',
      bgColor: 'bg-red-50',
      onClick: undefined,
      actionHint: undefined,
      hoverClass: '',
    },
    {
      title: 'Nivel de Participación',
      value: kpis?.participationLevel?.toFixed(1) || 0,
      icon: Users,
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50',
      onClick: openUserProgressModal,
      actionHint: 'Ver porcentaje de avance por usuario',
      hoverClass: 'cursor-pointer hover:border-indigo-300 hover:bg-indigo-50/20',
    }
  ];

  const filteredPrograms = (complianceData?.programs || []).filter((program) =>
    program.programName.toLowerCase().includes(programSearch.toLowerCase())
  );

  const filteredUsers = (userProgressData?.users || []).filter(
    (user) =>
      user.userName.toLowerCase().includes(userSearch.toLowerCase()) ||
      user.email.toLowerCase().includes(userSearch.toLowerCase())
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Bienvenido, {session?.user?.name || session?.user?.email}
          </h1>
          <p className="mt-2 text-gray-600">
            Panel de control del sistema de seguimiento de metas CETI
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          <Link href="/kanban">
            <Button className="ceti-button-primary">
              <FolderOpen className="h-4 w-4 mr-2" />
              Ver Tablero
            </Button>
          </Link>
          {canManagePrograms(session?.user?.role) && (
            <Link href="/programs">
              <Button variant="outline">
                <BarChart3 className="h-4 w-4 mr-2" />
                Gestionar Flujos de Trabajo
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {kpiCards.map((kpi, index) => {
          const IconComponent = kpi.icon;
          const isInteractive = Boolean(kpi.onClick);
          return (
            <Card
              key={index}
              onClick={kpi.onClick}
              role={isInteractive ? 'button' : undefined}
              tabIndex={isInteractive ? 0 : undefined}
              onKeyDown={
                isInteractive
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        kpi.onClick?.();
                      }
                    }
                  : undefined
              }
              className={cn(
                'hover:shadow-lg transition-all',
                kpi.hoverClass
              )}
            >
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-600 mb-1">
                      {kpi.title}
                    </p>
                    <p className="text-2xl font-bold text-gray-900">
                      {loading ? '...' : kpi.value}
                    </p>
                    {kpi.actionHint && (
                      <p className={cn('mt-2 text-xs font-medium flex items-center', kpi.color)}>
                        <span>{kpi.actionHint}</span>
                        <ChevronRight className="h-3.5 w-3.5 ml-1" />
                      </p>
                    )}
                  </div>
                  <div className={`p-3 rounded-full ${kpi.bgColor}`}>
                    <IconComponent className={`h-6 w-6 ${kpi.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Clock className="h-5 w-5 mr-2 text-orange-600" />
              Acciones Rápidas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link href="/kanban">
              <Button variant="outline" className="w-full justify-start">
                <FolderOpen className="h-4 w-4 mr-2" />
                Ver Tablero de Actividades
              </Button>
            </Link>
            <Link href="/search">
              <Button variant="outline" className="w-full justify-start">
                <BarChart3 className="h-4 w-4 mr-2" />
                Buscar Tareas
              </Button>
            </Link>
            <Link href="/reports">
              <Button variant="outline" className="w-full justify-start">
                <TrendingUp className="h-4 w-4 mr-2" />
                Ver Reportes
              </Button>
            </Link>
            {session?.user?.role === 'ADMIN' && (
              <Link href="/users">
                <Button variant="outline" className="w-full justify-start">
                  <Users className="h-4 w-4 mr-2" />
                  Gestionar Usuarios
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <BarChart3 className="h-5 w-5 mr-2 text-blue-600" />
              Resumen del Sistema
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Progreso General</span>
                <span className="text-sm font-medium">
                  {kpis?.completionRate?.toFixed(1) || 0}%
                </span>
              </div>
              <div className="progress-bar">
                <div
                  className="progress-fill bg-green-500"
                  style={{ width: `${kpis?.completionRate || 0}%` }}
                />
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Tiempo Promedio</span>
                <span className="text-sm font-medium">
                  {kpis?.averageCompletionTime?.toFixed(1) || 0} días
                </span>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Participación</span>
                <span className="text-sm font-medium">
                  {kpis?.participationLevel?.toFixed(1) || 0}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modal: Detalle de cumplimiento por flujo de trabajo */}
      <Dialog open={complianceModalOpen} onOpenChange={setComplianceModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <TrendingUp className="h-5 w-5 text-purple-600" />
              Cumplimiento por Flujo de Trabajo
            </DialogTitle>
            <DialogDescription>
              Detalle de tareas completadas y porcentaje de cumplimiento de cada flujo de trabajo.
            </DialogDescription>
          </DialogHeader>

          {complianceLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
            </div>
          ) : (
            <div className="flex flex-col flex-1 min-h-0 space-y-4">
              {complianceData && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-purple-50 border border-purple-100 rounded-lg p-3">
                    <p className="text-xs text-purple-700 font-medium">Cumplimiento Global</p>
                    <p className="text-xl font-bold text-purple-900">
                      {complianceData.overallCompletionRate.toFixed(1)}%
                    </p>
                  </div>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                    <p className="text-xs text-gray-600 font-medium">Flujos Registrados</p>
                    <p className="text-xl font-bold text-gray-900">
                      {complianceData.totalPrograms}
                    </p>
                  </div>
                  <div className="bg-green-50 border border-green-100 rounded-lg p-3">
                    <p className="text-xs text-green-700 font-medium">Tareas Completadas</p>
                    <p className="text-xl font-bold text-green-900">
                      {complianceData.completedTasks} / {complianceData.totalTasks}
                    </p>
                  </div>
                </div>
              )}

              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar flujo de trabajo..."
                  value={programSearch}
                  onChange={(e) => setProgramSearch(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>

              <div className="flex-1 overflow-y-auto pr-1 space-y-3">
                {filteredPrograms.length === 0 ? (
                  <p className="text-sm text-center text-gray-500 py-8">
                    No se encontraron flujos de trabajo.
                  </p>
                ) : (
                  filteredPrograms.map((program) => {
                    const statusBadge = getProgramStatusBadge(program.status);
                    return (
                      <div
                        key={program.programId}
                        className="p-4 rounded-lg border border-gray-200 bg-white hover:border-purple-200 transition-colors space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <FolderOpen className="h-4 w-4 text-purple-600 shrink-0" />
                              <h4 className="font-semibold text-gray-900 truncate">
                                {program.programName}
                              </h4>
                              <Badge variant="outline" className={cn('text-[11px]', statusBadge.className)}>
                                {statusBadge.label}
                              </Badge>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span
                              className={cn(
                                'text-lg font-bold',
                                program.totalTasks > 0
                                  ? getProgressTextColor(program.completionRate)
                                  : 'text-gray-400'
                              )}
                            >
                              {program.totalTasks > 0 ? `${program.completionRate.toFixed(1)}%` : 'Sin tareas'}
                            </span>
                          </div>
                        </div>

                        <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              program.totalTasks > 0
                                ? getProgressBarColor(program.completionRate)
                                : 'bg-gray-300'
                            )}
                            style={{ width: `${Math.min(100, program.completionRate)}%` }}
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                          <span className="font-medium text-green-700">
                            Completadas: {program.completedTasks}/{program.totalTasks}
                          </span>
                          <span className="text-blue-700">
                            En progreso: {program.inProgressTasks}
                          </span>
                          <span className="text-gray-600">
                            Por hacer: {program.pendingTasks}
                          </span>
                          {program.overdueTasks > 0 && (
                            <span className="text-red-600 font-medium">
                              En retraso: {program.overdueTasks}
                            </span>
                          )}
                          {program.totalTasks > 0 && (
                            <span className="ml-auto text-gray-500">
                              Avance promedio: <strong className="text-gray-700">{program.averageProgress.toFixed(1)}%</strong>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal: Porcentaje de avance por usuario */}
      <Dialog open={userProgressModalOpen} onOpenChange={setUserProgressModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Users className="h-5 w-5 text-indigo-600" />
              Porcentaje de Avance por Usuario
            </DialogTitle>
            <DialogDescription>
              Avance promedio de las tareas asignadas a cada usuario activo del sistema.
            </DialogDescription>
          </DialogHeader>

          {userProgressLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
          ) : (
            <div className="flex flex-col flex-1 min-h-0 space-y-4">
              {userProgressData && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-3">
                    <p className="text-xs text-indigo-700 font-medium">Avance Promedio</p>
                    <p className="text-xl font-bold text-indigo-900">
                      {userProgressData.overallAverageProgress.toFixed(1)}%
                    </p>
                  </div>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                    <p className="text-xs text-gray-600 font-medium">Usuarios con Tareas</p>
                    <p className="text-xl font-bold text-gray-900">
                      {userProgressData.usersWithTasks} / {userProgressData.totalUsers}
                    </p>
                  </div>
                  <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
                    <p className="text-xs text-blue-700 font-medium">Usuarios Activos</p>
                    <p className="text-xl font-bold text-blue-900">
                      {userProgressData.totalUsers}
                    </p>
                  </div>
                </div>
              )}

              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nombre o correo..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>

              <div className="flex-1 overflow-y-auto pr-1 space-y-3">
                {filteredUsers.length === 0 ? (
                  <p className="text-sm text-center text-gray-500 py-8">
                    No se encontraron usuarios.
                  </p>
                ) : (
                  filteredUsers.map((user) => (
                    <div
                      key={user.userId}
                      className="p-4 rounded-lg border border-gray-200 bg-white hover:border-indigo-200 transition-colors space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-semibold flex items-center justify-center shrink-0 text-sm">
                            {user.userName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-semibold text-gray-900 truncate">
                                {user.userName}
                              </h4>
                              <Badge
                                variant={getRoleBadgeVariant(user.role)}
                                className={cn(
                                  'text-[10px]',
                                  user.role === 'COORDINADOR' && 'bg-blue-50 text-blue-700 border-blue-200'
                                )}
                              >
                                {getRoleLabel(user.role)}
                              </Badge>
                            </div>
                            <p className="text-xs text-gray-500 truncate">{user.email}</p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span
                            className={cn(
                              'text-lg font-bold',
                              user.totalTasks > 0
                                ? getProgressTextColor(user.averageProgress)
                                : 'text-gray-400'
                            )}
                          >
                            {user.totalTasks > 0 ? `${user.averageProgress.toFixed(1)}%` : 'Sin tareas'}
                          </span>
                          {user.totalTasks > 0 && (
                            <p className="text-[11px] text-gray-500">avance</p>
                          )}
                        </div>
                      </div>

                      <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all',
                            user.totalTasks > 0
                              ? getProgressBarColor(user.averageProgress)
                              : 'bg-gray-300'
                          )}
                          style={{ width: `${Math.min(100, user.averageProgress)}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                        <span className="font-medium text-green-700">
                          Completadas: {user.completedTasks}/{user.totalTasks}
                        </span>
                        <span className="text-blue-700">
                          En progreso: {user.inProgressTasks}
                        </span>
                        <span className="text-gray-600">
                          Por hacer: {user.pendingTasks}
                        </span>
                        {user.overdueTasks > 0 && (
                          <span className="text-red-600 font-medium">
                            En retraso: {user.overdueTasks}
                          </span>
                        )}
                        <span className="ml-auto flex items-center text-gray-500">
                          <MessageCircle className="h-3.5 w-3.5 mr-1" />
                          {user.commentsCount} {user.commentsCount === 1 ? 'comentario' : 'comentarios'}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
