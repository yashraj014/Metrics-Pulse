import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProjects = useCallback(async () => {
    if (!user) {
      await Promise.resolve();
      setProjects([]);
      setActiveProject(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/projects');
      const list = res.data.projects || [];
      setProjects(list);

      // Restore active project from localStorage or default to first project
      const savedId = localStorage.getItem('metricspulse_active_project');
      const matched = list.find(p => p.id === savedId);

      if (matched) {
        setActiveProject(matched);
      } else if (list.length > 0) {
        setActiveProject(list[0]);
        localStorage.setItem('metricspulse_active_project', list[0].id);
      } else {
        setActiveProject(null);
      }
    } catch (err) {
      console.error('Error fetching projects:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProjects();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchProjects]);

  const selectProject = (project) => {
    setActiveProject(project);
    if (project?.id) {
      localStorage.setItem('metricspulse_active_project', project.id);
    } else {
      localStorage.removeItem('metricspulse_active_project');
    }
  };

  const createProject = async (name, description) => {
    const res = await api.post('/projects', { name, description });
    const newProj = res.data.project;
    setProjects(prev => [newProj, ...prev]);
    selectProject(newProj);
    return newProj;
  };

  const updateProject = async (id, name, description) => {
    const res = await api.patch(`/projects/${id}`, { name, description });
    const updated = res.data.project;
    setProjects(prev => prev.map(p => p.id === id ? updated : p));
    if (activeProject?.id === id) {
      setActiveProject(updated);
    }
    return updated;
  };

  const deleteProject = async (id) => {
    await api.delete(`/projects/${id}`);
    const remaining = projects.filter(p => p.id !== id);
    setProjects(remaining);
    if (activeProject?.id === id) {
      selectProject(remaining[0] || null);
    }
  };

  return (
    <ProjectContext.Provider value={{
      projects,
      activeProject,
      loading,
      selectProject,
      createProject,
      updateProject,
      deleteProject,
      refreshProjects: fetchProjects
    }}>
      {children}
    </ProjectContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProject must be used within a ProjectProvider');
  }
  return context;
}
