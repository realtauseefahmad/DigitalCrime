import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { api } from '@/services/api';
import { PageHeader } from '@/components/ui/PageHeader';

const caseSchema = z.object({
  title: z.string().min(3, 'Case title must be at least 3 characters'),
  description: z.string().optional(),
  priority: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
  collaboration_enabled: z.boolean(),
});

export const CreateCasePage: React.FC = () => {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof caseSchema>>({
    resolver: zodResolver(caseSchema),
    defaultValues: { priority: 'MEDIUM', collaboration_enabled: true },
  });

  const onSubmit = async (values: z.infer<typeof caseSchema>) => {
    setServerError(null);
    try {
      const res = await api.post('/cases', values);
      navigate(`/cases/${res.data.case.id}`);
    } catch (err: any) {
      setServerError(err.response?.data?.message || 'Failed to create case.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link to="/cases" className="inline-flex items-center gap-2 text-xs text-[#94A3B8] hover:text-white">
        <ArrowLeft className="w-4 h-4" /> Back to Cases
      </Link>
      <PageHeader
        title="Create Investigation Case"
        subtitle="Open a new forensic investigation workspace with a unique case identifier."
      />

      <div className="dca-card p-6">
        {serverError && (
          <div className="mb-4 p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#F87171] flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Case Name *</label>
            <input
              {...register('title')}
              className="dca-input"
              placeholder="e.g., Incident Response — Web Server Intrusion"
            />
            {errors.title && <p className="mt-1 text-xs text-[#F87171]">{errors.title.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Description</label>
            <textarea
              {...register('description')}
              rows={4}
              className="dca-input"
              placeholder="Scope, affected assets, initial triage notes..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Priority</label>
              <select {...register('priority')} className="dca-input">
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2.5 text-sm text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  {...register('collaboration_enabled')}
                  className="rounded border-[#1E2942] bg-[#101629] text-[#8B5CF6]"
                />
                Enable multi-investigator collaboration
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Link to="/cases" className="dca-btn-secondary">
              Cancel
            </Link>
            <button type="submit" disabled={isSubmitting} className="dca-btn-primary">
              {isSubmitting ? 'Creating...' : 'Create Investigation Case'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
