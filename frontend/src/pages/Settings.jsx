import { useState } from 'react';
import { useProject } from '../context/ProjectContext';
import { useAuth } from '../context/AuthContext';
import CreateProjectModal from '../components/common/CreateProjectModal';

function ProfileForm({ user, updateProfile }) {
  const [name, setName] = useState(user?.name || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setProfileSaving(true);
      setProfileError('');
      setProfileSuccess('');
      await updateProfile({ name: name.trim() });
      setProfileSuccess('Saved.');
      setTimeout(() => setProfileSuccess(''), 3000);
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  return (
    <div className="rounded-md border border-[#262936] bg-[#161820] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#262936] bg-[#111218] flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#e6e8f0]">User Profile</h3>
        {profileSuccess && <span className="text-[13px] text-[#34d399]">{profileSuccess}</span>}
        {profileError && <span className="text-[13px] text-[#f87171]">{profileError}</span>}
      </div>

      <form onSubmit={handleProfileSave} className="p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">Display Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3.5 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-sm focus:outline-hidden focus:border-[#8b5cf6]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">Email Address</label>
            <input
              type="email"
              readOnly
              value={user?.email || ''}
              className="w-full px-3.5 py-2 rounded-md bg-[#0a0b0f]/60 border border-[#262936] text-[#666b80] text-[13px] cursor-not-allowed font-mono select-all"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={profileSaving}
            className="px-4 py-2 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-[13px] font-medium cursor-pointer disabled:opacity-50"
          >
            {profileSaving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}

function ProjectSettingsCard({ activeProject, updateProject, deleteProject }) {
  const [projectName, setProjectName] = useState(activeProject.name || '');
  const [projectDescription, setProjectDescription] = useState(activeProject.description || '');
  const [copied, setCopied] = useState(false);
  const [projectSaving, setProjectSaving] = useState(false);
  const [projectSuccess, setProjectSuccess] = useState('');
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const handleProjectSave = async (e) => {
    e.preventDefault();
    if (!projectName.trim()) return;

    try {
      setProjectSaving(true);
      await updateProject(activeProject.id, projectName.trim(), projectDescription.trim());
      setProjectSuccess('Project updated.');
      setTimeout(() => setProjectSuccess(''), 2500);
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to update project.');
    } finally {
      setProjectSaving(false);
    }
  };

  const handleProjectDelete = async () => {
    if (deleteConfirmName !== activeProject.name) {
      setDeleteError(`Type "${activeProject.name}" to confirm deletion.`);
      return;
    }

    try {
      setDeleteError('');
      await deleteProject(activeProject.id);
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to delete project.');
    }
  };

  const copyProjectId = () => {
    navigator.clipboard.writeText(activeProject.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-md border border-[#262936] bg-[#161820] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#262936] bg-[#111218] flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#e6e8f0]">Project: {activeProject.name}</h3>
        {projectSuccess && <span className="text-[13px] text-[#34d399]">{projectSuccess}</span>}
      </div>

      <div className="p-5 space-y-5">
        <div>
          <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">Project UUID</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={activeProject.id}
              className="w-full px-3.5 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#d4d7e3] font-mono text-[13px] select-all"
            />
            <button
              onClick={copyProjectId}
              className="px-4 py-2 rounded-md bg-[#262936] hover:bg-[#343849] text-[#e6e8f0] text-[13px] font-medium cursor-pointer shrink-0"
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <form onSubmit={handleProjectSave} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">Project Name</label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              required
              className="w-full px-3.5 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-sm focus:outline-hidden focus:border-[#8b5cf6]"
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">Description</label>
            <textarea
              rows={3}
              value={projectDescription}
              onChange={(e) => setProjectDescription(e.target.value)}
              placeholder="Describe this project..."
              className="w-full px-3.5 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-sm focus:outline-hidden focus:border-[#8b5cf6] resize-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={projectSaving}
              className="px-4 py-2 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-[13px] font-medium cursor-pointer disabled:opacity-50"
            >
              {projectSaving ? 'Saving...' : 'Save Project'}
            </button>
          </div>
        </form>

        <div className="pt-4 border-t border-[#262936] space-y-2.5">
          <div className="text-[13px] font-semibold text-[#f87171]">Delete Project</div>
          <p className="text-[13px] text-[#9499ad]">
            Permanently delete this project and all associated events, API keys, and incidents. Type{' '}
            <span className="font-mono text-[#e6e8f0]">{activeProject.name}</span> to confirm.
          </p>
          {deleteError && <div className="text-[13px] text-[#f87171]">{deleteError}</div>}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder={activeProject.name}
              value={deleteConfirmName}
              onChange={(e) => setDeleteConfirmName(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-[13px] focus:outline-hidden focus:border-[#f87171]"
            />
            <button
              onClick={handleProjectDelete}
              className="px-4 py-2 rounded-md bg-[#f87171]/15 hover:bg-[#f87171]/25 border border-[#f87171]/40 text-[#f87171] text-[13px] font-medium cursor-pointer shrink-0"
            >
              Delete Project
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Settings() {
  const { user, updateProfile } = useAuth();
  const { activeProject, updateProject, deleteProject } = useProject();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    if (!currentPassword) return setPasswordError('Current password is required.');
    if (newPassword.length < 6) return setPasswordError('New password must be at least 6 characters.');
    if (newPassword !== confirmPassword) return setPasswordError('Passwords do not match.');

    try {
      setPasswordSaving(true);
      setPasswordError('');
      setPasswordSuccess('');
      await updateProfile({ currentPassword, newPassword });
      setPasswordSuccess('Updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(''), 3000);
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6 text-sm font-sans">
      <div className="pb-4 border-b border-[#262936]">
        <h2 className="text-xl font-semibold text-[#e6e8f0]">Settings</h2>
        <p className="text-[13px] text-[#9499ad] mt-1">
          Manage your account profile, password, and active project workspace
        </p>
      </div>

      <ProfileForm key={user?.id || 'guest'} user={user} updateProfile={updateProfile} />

      <div className="rounded-md border border-[#262936] bg-[#161820] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#262936] bg-[#111218] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#e6e8f0]">Change Password</h3>
          {passwordSuccess && <span className="text-[13px] text-[#34d399]">{passwordSuccess}</span>}
          {passwordError && <span className="text-[13px] text-[#f87171]">{passwordError}</span>}
        </div>

        <form onSubmit={handlePasswordSave} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-3.5 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-sm focus:outline-hidden focus:border-[#8b5cf6]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                placeholder="6+ chars"
                className="w-full px-3.5 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-sm focus:outline-hidden focus:border-[#8b5cf6]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-3.5 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-sm focus:outline-hidden focus:border-[#8b5cf6]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={passwordSaving}
              className="px-4 py-2 rounded-md bg-[#262936] hover:bg-[#343849] text-[#e6e8f0] text-[13px] font-medium cursor-pointer disabled:opacity-50"
            >
              {passwordSaving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>

      {!activeProject ? (
        <div className="rounded-md border border-[#262936] bg-[#161820] p-8 text-center space-y-3">
          <h3 className="text-base font-semibold text-[#e6e8f0]">No Project Selected</h3>
          <p className="text-[13px] text-[#9499ad] max-w-sm mx-auto">
            Create a project workspace to manage its settings and API keys.
          </p>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-[13px] font-medium cursor-pointer"
          >
            + New Project
          </button>
        </div>
      ) : (
        <ProjectSettingsCard
          key={activeProject.id}
          activeProject={activeProject}
          updateProject={updateProject}
          deleteProject={deleteProject}
        />
      )}

      <CreateProjectModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
      />
    </div>
  );
}
