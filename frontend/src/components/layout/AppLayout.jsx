import { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useProject } from '../../context/ProjectContext';
import CreateProjectModal from '../common/CreateProjectModal';
import AskAiDrawer from '../ai/AskAiDrawer';

const NAV_ITEMS = [
  { name: 'Overview', path: '/' },
  { name: 'Endpoints', path: '/endpoints' },
  { name: 'Live Events', path: '/events' },
  { name: 'Incidents & Alerts', path: '/incidents' },
  { name: 'API Keys', path: '/api-keys' },
  { name: 'Settings', path: '/settings' },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { projects, activeProject, selectProject } = useProject();

  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [askAiOpen, setAskAiOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sidebarContent = (
    <>
      {/* Obsidian Vault Brand */}
      <div className="h-12 px-4 border-b border-[#262936] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-md bg-[#8b5cf6]/20 border border-[#8b5cf6]/50 flex items-center justify-center text-[#a78bfa] font-mono font-semibold text-xs">
            M
          </div>
          <div>
            <div className="font-semibold text-[#e6e8f0] tracking-tight text-xs">
              MetricsPulse
            </div>
            <div className="text-[10px] text-[#666b80]">API Vault</div>
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="md:hidden text-[#9499ad] hover:text-white text-xs px-1.5 py-0.5 cursor-pointer"
        >
          Close
        </button>
      </div>

      {/* Project Switcher */}
      <div className="p-3 border-b border-[#262936] relative">
        <div className="text-[10px] uppercase tracking-wider text-[#666b80] font-medium mb-1.5">
          Project
        </div>
        <button
          onClick={() => setProjectDropdownOpen(!projectDropdownOpen)}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md bg-[#161820] border border-[#262936] hover:border-[#343849] text-[#e6e8f0] transition-colors cursor-pointer text-left"
        >
          <span className="truncate text-xs font-medium">
            {activeProject ? activeProject.name : 'Select project...'}
          </span>
          <span className="text-[#666b80] text-[10px] ml-2">▾</span>
        </button>

        {projectDropdownOpen && (
          <div className="absolute top-full left-3 right-3 mt-1 rounded-md bg-[#161820] border border-[#343849] shadow-2xl z-40 py-1 max-h-56 overflow-y-auto">
            {projects.length === 0 ? (
              <div className="px-3 py-2 text-[11px] text-[#666b80]">
                No projects yet
              </div>
            ) : (
              projects.map((proj) => (
                <button
                  key={proj.id}
                  onClick={() => {
                    selectProject(proj);
                    setProjectDropdownOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-[#1d202a] transition-colors cursor-pointer ${
                    activeProject?.id === proj.id ? 'text-[#a78bfa] font-medium bg-[#8b5cf6]/10' : 'text-[#d4d7e3]'
                  }`}
                >
                  <span className="truncate">{proj.name}</span>
                  {activeProject?.id === proj.id && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8b5cf6] shrink-0" />
                  )}
                </button>
              ))
            )}

            <div className="border-t border-[#262936] mt-1 pt-1 px-1">
              <button
                onClick={() => {
                  setProjectDropdownOpen(false);
                  setCreateProjectOpen(true);
                }}
                className="w-full px-2 py-1.5 text-left text-xs text-[#a78bfa] hover:bg-[#1d202a] rounded-sm transition-colors cursor-pointer font-medium"
              >
                + New Project
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Minimal Obsidian Text Navigation */}
      <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2 rounded-md text-xs transition-colors ${
                isActive
                  ? 'bg-[#8b5cf6]/12 text-[#e6e8f0] font-medium border-l-2 border-[#8b5cf6]'
                  : 'text-[#9499ad] hover:text-[#e6e8f0] hover:bg-[#161820]'
              }`
            }
          >
            <span>{item.name}</span>
          </NavLink>
        ))}
      </nav>

      {/* Ask AI Trigger */}
      <div className="p-3 border-t border-[#262936]">
        <button
          onClick={() => {
            setMobileMenuOpen(false);
            setAskAiOpen(true);
          }}
          className="w-full px-3 py-2 rounded-md bg-[#161820] hover:bg-[#1d202a] border border-[#262936] hover:border-[#8b5cf6]/50 text-[#e6e8f0] transition-colors flex items-center justify-between text-xs cursor-pointer"
        >
          <span>Ask MetricsPulse</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-[#8b5cf6]/15 text-[#a78bfa] font-mono">
            AI
          </span>
        </button>
      </div>

      {/* User Footer */}
      <div className="p-3 border-t border-[#262936] flex items-center justify-between bg-[#111218]">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-6 h-6 rounded-full bg-[#161820] border border-[#262936] flex items-center justify-center text-[10px] font-mono font-semibold text-[#a78bfa] shrink-0 uppercase">
            {user?.name ? user.name.slice(0, 2) : 'US'}
          </div>
          <div className="truncate">
            <span className="block text-xs font-medium text-[#e6e8f0] truncate">{user?.name || 'User'}</span>
            <span className="block text-[10px] text-[#666b80] truncate font-mono">{user?.email || ''}</span>
          </div>
        </div>
        <button
          onClick={logout}
          className="text-[11px] text-[#9499ad] hover:text-[#f87171] transition-colors cursor-pointer shrink-0 ml-2"
        >
          Log out
        </button>
      </div>
    </>
  );

  return (
    <div className="flex h-screen bg-[#0d0e12] text-[#d4d7e3] overflow-hidden font-sans text-xs">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-56 border-r border-[#262936] bg-[#111218] flex-col shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex bg-black/70">
          <aside className="w-64 border-r border-[#262936] bg-[#111218] flex flex-col h-full">
            {sidebarContent}
          </aside>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#0d0e12]">
        <header className="h-12 border-b border-[#262936] bg-[#111218]/80 backdrop-blur-xs flex items-center justify-between px-4 sm:px-6 shrink-0">
          <div className="flex items-center gap-2.5 text-xs">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden px-2 py-1 rounded-md border border-[#262936] bg-[#161820] text-[#e6e8f0] cursor-pointer"
            >
              Menu
            </button>
            <span className="text-[#666b80]">Workspace</span>
            <span className="text-[#343849]">/</span>
            <span className="text-[#e6e8f0] font-medium">
              {activeProject ? activeProject.name : 'No Project'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setAskAiOpen(true)}
              className="px-3 py-1.5 rounded-md bg-[#8b5cf6]/15 hover:bg-[#8b5cf6]/25 border border-[#8b5cf6]/40 text-[#a78bfa] text-xs font-medium transition-colors cursor-pointer"
            >
              Ask AI
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#0d0e12]">
          {projects.length === 0 && (
            <div className="mb-5 p-4 rounded-md border border-[#8b5cf6]/30 bg-[#161820] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-xs font-semibold text-[#e6e8f0]">Create your first project</h3>
                <p className="text-xs text-[#9499ad] mt-0.5">
                  Initialize a project workspace to capture API telemetry, track percentiles, and investigate incidents.
                </p>
              </div>
              <button
                onClick={() => setCreateProjectOpen(true)}
                className="px-3.5 py-1.5 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
              >
                + New Project
              </button>
            </div>
          )}

          <Outlet />
        </main>
      </div>

      <CreateProjectModal
        isOpen={createProjectOpen}
        onClose={() => setCreateProjectOpen(false)}
      />

      <AskAiDrawer
        isOpen={askAiOpen}
        onClose={() => setAskAiOpen(false)}
        onRequestCreateProject={() => setCreateProjectOpen(true)}
      />
    </div>
  );
}
