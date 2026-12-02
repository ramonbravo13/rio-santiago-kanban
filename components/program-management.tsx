
'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Plus, Search, Edit, Trash2, Calendar, Users, CheckSquare, FolderOpen, Target } from 'lucide-react';
import toast from 'react-hot-toast';
import { canManagePrograms } from '@/lib/roles';

interface Program {
  id: string;
  name: string;
  description: string | null;
  generalObjective: string;
  startDate: string;
  endDate: string;
  status: 'ACTIVO' | 'CERRADO' | 'CANCELADO';
  createdAt: string;
  updatedAt: string;
  userAssignments?: Array<{
    userId: string;
  }>;
  _count: {
    tasks: number;
    userAssignments: number;
  };
}

export function ProgramManagement() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === 'ADMIN';
  const isCoordinator = session?.user?.role === 'COORDINADOR';
  const canCreateProgram = canManagePrograms(session?.user?.role);

  const canEditProgram = (program: Program) =>
    isAdmin ||
    (isCoordinator && !!program.userAssignments?.some((a) => a.userId === session?.user?.id));
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<Program | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    generalObjective: '',
    startDate: '',
    endDate: '',
    status: 'ACTIVO' as 'ACTIVO' | 'CERRADO' | 'CANCELADO'
  });

  useEffect(() => {
    fetchPrograms();
  }, []);

  const fetchWithRetry = async (url: string, retries = 2, delay = 1000) => {
    for (let i = 0; i < retries; i++) {
      try {
        const response = await fetch(url);
        if (response.ok) return await response.json();
        if (i === retries - 1) throw new Error(`HTTP error! status: ${response.status}`);
      } catch (error) {
        if (i === retries - 1) throw error;
        await new Promise(resolve => setTimeout(resolve, delay + Math.random() * 1000));
      }
    }
  };

  const fetchPrograms = async () => {
    try {
      setLoading(true);
      const data = await fetchWithRetry('/api/programs');
      setPrograms(data);
    } catch (error) {
      console.error('Error:', error);
      toast.error('Error al cargar flujos de trabajo');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProgram = async () => {
    if (!formData.name || !formData.generalObjective || !formData.startDate || !formData.endDate) {
      toast.error('Todos los campos requeridos deben ser completados');
      return;
    }

    if (new Date(formData.startDate) >= new Date(formData.endDate)) {
      toast.error('La fecha de fin debe ser posterior a la fecha de inicio');
      return;
    }

    try {
      const response = await fetch('/api/programs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        toast.success('Flujo de trabajo creado exitosamente');
        setIsCreateModalOpen(false);
        setFormData({
          name: '',
          description: '',
          generalObjective: '',
          startDate: '',
          endDate: '',
          status: 'ACTIVO'
        });
        fetchPrograms();
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Error al crear flujo de trabajo');
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('Error de conexión');
    }
  };

  const handleUpdateProgram = async () => {
    if (!editingProgram || !formData.name || !formData.generalObjective || !formData.startDate || !formData.endDate) {
      toast.error('Todos los campos requeridos deben ser completados');
      return;
    }

    if (new Date(formData.startDate) >= new Date(formData.endDate)) {
      toast.error('La fecha de fin debe ser posterior a la fecha de inicio');
      return;
    }

    try {
      const response = await fetch(`/api/programs/${editingProgram.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        toast.success('Flujo de trabajo actualizado exitosamente');
        setEditingProgram(null);
        setFormData({
          name: '',
          description: '',
          generalObjective: '',
          startDate: '',
          endDate: '',
          status: 'ACTIVO'
        });
        fetchPrograms();
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Error al actualizar flujo de trabajo');
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('Error de conexión');
    }
  };

  const handleDeleteProgram = async (programId: string) => {
    try {
      const response = await fetch(`/api/programs/${programId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        toast.success('Flujo de trabajo eliminado exitosamente');
        fetchPrograms();
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Error al eliminar flujo de trabajo');
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('Error de conexión');
    }
  };

  const openEditModal = (program: Program) => {
    setEditingProgram(program);
    setFormData({
      name: program.name,
      description: program.description || '',
      generalObjective: program.generalObjective,
      startDate: new Date(program.startDate).toISOString().split('T')[0],
      endDate: new Date(program.endDate).toISOString().split('T')[0],
      status: program.status
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVO':
        return 'bg-green-100 text-green-800';
      case 'CERRADO':
        return 'bg-blue-100 text-blue-800';
      case 'CANCELADO':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'ACTIVO':
        return 'Activo';
      case 'CERRADO':
        return 'Cerrado';
      case 'CANCELADO':
        return 'Cancelado';
      default:
        return status;
    }
  };

  const filteredPrograms = programs.filter(program => {
    const matchesSearch = program.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         program.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         program.generalObjective.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = filterStatus === 'all' || program.status === filterStatus;
    
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header con filtros y crear programa */}
      <div className="flex flex-col lg:flex-row gap-4 justify-between">
        <div className="flex flex-col sm:flex-row gap-4 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar flujos de trabajo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>

          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder="Filtrar por estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los estados</SelectItem>
              <SelectItem value="ACTIVO">Activos</SelectItem>
              <SelectItem value="CERRADO">Cerrados</SelectItem>
              <SelectItem value="CANCELADO">Cancelados</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {canCreateProgram && (
          <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
            <DialogTrigger asChild>
              <Button className="ceti-button-primary">
                <Plus className="h-4 w-4 mr-2" />
                Nuevo Flujo de Trabajo
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Crear Nuevo Flujo de Trabajo</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="create-name">Nombre del Flujo de Trabajo *</Label>
                    <Input
                      id="create-name"
                      value={formData.name}
                      onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Nombre del flujo de trabajo"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="create-status">Estado</Label>
                    <Select value={formData.status} onValueChange={(value) => setFormData(prev => ({ ...prev, status: value as any }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ACTIVO">Activo</SelectItem>
                        <SelectItem value="CERRADO">Cerrado</SelectItem>
                        <SelectItem value="CANCELADO">Cancelado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="create-description">Descripción</Label>
                  <Textarea
                    id="create-description"
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Descripción del flujo de trabajo"
                    rows={3}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="create-objective">Objetivo General *</Label>
                  <Textarea
                    id="create-objective"
                    value={formData.generalObjective}
                    onChange={(e) => setFormData(prev => ({ ...prev, generalObjective: e.target.value }))}
                    placeholder="Objetivo general del flujo de trabajo"
                    rows={3}
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="create-start">Fecha de Inicio *</Label>
                    <Input
                      id="create-start"
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="create-end">Fecha de Fin *</Label>
                    <Input
                      id="create-end"
                      type="date"
                      value={formData.endDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateModalOpen(false)}>
                  Cancelar
                </Button>
                <Button onClick={handleCreateProgram}>
                  Crear Flujo de Trabajo
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Lista de programas */}
      <div className="grid gap-6">
        {filteredPrograms.map((program) => (
          <Card key={program.id} className="hover:shadow-md transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <div className="flex items-center space-x-3">
                    <FolderOpen className="h-5 w-5 text-primary" />
                    <CardTitle className="text-xl">{program.name}</CardTitle>
                    <Badge className={getStatusColor(program.status)}>
                      {getStatusText(program.status)}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{program.description}</p>
                </div>
                
                {(canEditProgram(program) || isAdmin) && (
                  <div className="flex items-center space-x-2">
                    {canEditProgram(program) && (
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => openEditModal(program)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    )}
                    
                    {isAdmin && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="icon">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>¿Eliminar flujo de trabajo?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Esta acción no se puede deshacer. Se eliminará el flujo de trabajo y todas las tareas asociadas.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDeleteProgram(program.id)}>
                              Eliminar
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                )}
              </div>
            </CardHeader>
            
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-start space-x-2">
                  <Target className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Objetivo General:</p>
                    <p className="text-sm text-muted-foreground">{program.generalObjective}</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="font-medium">Inicio</p>
                      <p className="text-muted-foreground">
                        {new Date(program.startDate).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="font-medium">Fin</p>
                      <p className="text-muted-foreground">
                        {new Date(program.endDate).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <CheckSquare className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="font-medium">Tareas</p>
                      <p className="text-muted-foreground">{program._count.tasks}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="font-medium">Colaboradores</p>
                      <p className="text-muted-foreground">{program._count.userAssignments}</p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Modal de edición */}
      <Dialog open={!!editingProgram} onOpenChange={(open) => !open && setEditingProgram(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar Flujo de Trabajo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">Nombre del Flujo de Trabajo *</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Nombre del flujo de trabajo"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-status">Estado</Label>
                <Select value={formData.status} onValueChange={(value) => setFormData(prev => ({ ...prev, status: value as any }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVO">Activo</SelectItem>
                    <SelectItem value="CERRADO">Cerrado</SelectItem>
                    <SelectItem value="CANCELADO">Cancelado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="edit-description">Descripción</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Descripción del flujo de trabajo"
                rows={3}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="edit-objective">Objetivo General *</Label>
              <Textarea
                id="edit-objective"
                value={formData.generalObjective}
                onChange={(e) => setFormData(prev => ({ ...prev, generalObjective: e.target.value }))}
                placeholder="Objetivo general del flujo de trabajo"
                rows={3}
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-start">Fecha de Inicio *</Label>
                <Input
                  id="edit-start"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-end">Fecha de Fin *</Label>
                <Input
                  id="edit-end"
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingProgram(null)}>
              Cancelar
            </Button>
            <Button onClick={handleUpdateProgram}>
              Actualizar Flujo de Trabajo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {filteredPrograms.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <FolderOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No se encontraron flujos de trabajo</h3>
            <p className="text-muted-foreground mb-4">
              {searchTerm || filterStatus !== 'all' 
                ? 'No hay flujos de trabajo que coincidan con los filtros seleccionados.' 
                : 'Aún no hay flujos de trabajo registrados.'}
            </p>
            {canCreateProgram && (
              <Button onClick={() => setIsCreateModalOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Crear Primer Flujo de Trabajo
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
