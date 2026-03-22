import { useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { motion } from 'framer-motion';
import { User, Mail, Phone, Shield, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../utils/api';
import useAuthStore from '../../store/authStore';
import { PageLoader } from '../../components/shared/UI';
import { initials } from '../../utils/helpers';

export default function CustomerProfilePage() {
  const { user, updateUser } = useAuthStore();
  const { register, handleSubmit, reset, formState: { isDirty } } = useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get('/auth/me').then(r => r.data.data)
  });

  useEffect(() => {
    if (data) reset({ name: data.name, phone: data.phone, avatar: data.avatar });
  }, [data, reset]);

  const updateProfile = useMutation({
    mutationFn: (body) => api.put('/auth/me', body),
    onSuccess: (res) => {
      updateUser(res.data.data);
      toast.success('Profile updated!');
    },
    onError: () => toast.error('Failed to update profile.')
  });

  if (isLoading) return <PageLoader />;

  return (
    <div className="page-container py-10 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">My Profile</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your account information</p>
      </div>

      {/* Avatar */}
      <div className="card p-6 mb-6 flex items-center gap-4">
        <div className="w-16 h-16 bg-primary-600 rounded-2xl flex items-center justify-center text-white text-2xl font-bold">
          {initials(user?.name)}
        </div>
        <div>
          <p className="font-semibold text-gray-900">{user?.name}</p>
          <p className="text-sm text-gray-500">{user?.email}</p>
          <span className="badge badge-primary mt-1 capitalize">{user?.role}</span>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit(d => updateProfile.mutate(d))} className="card p-6 space-y-5">
        <h2 className="font-bold text-gray-900">Personal Information</h2>

        <div>
          <label className="label flex items-center gap-2">
            <User className="w-3.5 h-3.5 text-gray-400" /> Full Name
          </label>
          <input className="input" {...register('name')} placeholder="Your full name" />
        </div>

        <div>
          <label className="label flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 text-gray-400" /> Email
          </label>
          <input
            type="email"
            className="input bg-gray-50 cursor-not-allowed"
            value={user?.email || ''}
            disabled
          />
          <p className="text-xs text-gray-400 mt-1">Email cannot be changed.</p>
        </div>

        <div>
          <label className="label flex items-center gap-2">
            <Phone className="w-3.5 h-3.5 text-gray-400" /> Phone
          </label>
          <input className="input" {...register('phone')} placeholder="+1 555 000 0000" />
        </div>

        <button
          type="submit"
          disabled={!isDirty || updateProfile.isPending}
          className="btn-primary"
        >
          <Save className="w-4 h-4" />
          {updateProfile.isPending ? 'Saving…' : 'Save Changes'}
        </button>
      </form>

      {/* Security section */}
      <div className="card p-6 mt-6">
        <h2 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Shield className="w-4 h-4 text-primary-500" /> Security
        </h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between py-3 border-b border-gray-50">
            <div>
              <p className="text-sm font-medium text-gray-900">Password</p>
              <p className="text-xs text-gray-500">Last changed: Never</p>
            </div>
            <button className="btn-secondary text-sm px-4 py-2">Change Password</button>
          </div>
          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-medium text-gray-900">Two-Factor Authentication</p>
              <p className="text-xs text-gray-500">Add an extra layer of security</p>
            </div>
            <button className="btn-secondary text-sm px-4 py-2">Enable 2FA</button>
          </div>
        </div>
      </div>
    </div>
  );
}
