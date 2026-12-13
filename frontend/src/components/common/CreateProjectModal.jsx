import { useState } from 'react';
import { X } from 'lucide-react';
import { useProject } from '../../context/ProjectContext';

export default function CreateProjectModal({ isOpen, onClose }) {
  const { createProject } = useProject();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Project name is required');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await createProject(name.trim(), description.trim());
      setName('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 font-sans text-sm">
      <div className="w-full max-w-md rounded-md border border-[#262936] bg-[#161820] p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#262936]">
          <span className="text-[#e6e8f0] font-semibold text-base">New Project</span>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="text-[#9499ad] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-3.5 p-3 rounded-md border border-[#f87171]/40 bg-[#f87171]/10 text-[#f87171] text-[13px]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">
              Project Name
            </label>
            <input
              type="text"
              placeholder="e.g. Production API Gateway"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] focus:outline-hidden focus:border-[#8b5cf6] transition-colors text-sm"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">
              Description (Optional)
            </label>
            <textarea
              placeholder="Brief note about this backend service..."
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] focus:outline-hidden focus:border-[#8b5cf6] transition-colors text-sm resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3.5 border-t border-[#262936]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md border border-[#262936] text-[#9499ad] hover:bg-[#1d202a] text-[13px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white font-medium text-[13px] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
