import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { HiOutlineMail, HiOutlineClipboardCopy, HiOutlineSparkles, HiOutlineRefresh } from 'react-icons/hi';
import { generateColdEmail, getColdEmailTemplates } from '../../api/intern';
import Card from '../../components/Card';
import toast from 'react-hot-toast';

export default function ColdEmail() {
  const [form, setForm] = useState({
    recipientName: '',
    recipientRole: '',
    company: '',
    purpose: '',
    tone: 'professional',
    highlights: '',
  });
  const [generatedEmail, setGeneratedEmail] = useState(null);

  const { data: templates } = useQuery({
    queryKey: ['email-templates'],
    queryFn: async () => {
      const res = await getColdEmailTemplates();
      return res.data.templates || [];
    },
  });

  const generateMutation = useMutation({
    mutationFn: (data) => generateColdEmail(data),
    onSuccess: (res) => {
      setGeneratedEmail(res.data.email);
      toast.success('Email generated!');
    },
    onError: () => toast.error('Failed to generate email'),
  });

  const handleGenerate = () => {
    if (!form.recipientName || !form.company || !form.purpose) {
      toast.error('Please fill in required fields');
      return;
    }
    generateMutation.mutate(form);
  };

  const copyToClipboard = () => {
    if (generatedEmail) {
      navigator.clipboard.writeText(`Subject: ${generatedEmail.subject}\n\n${generatedEmail.body}`);
      toast.success('Copied to clipboard!');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Cold Email Generator</h1>
        <p className="page-subtitle">AI-powered professional emails for outreach</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form */}
        <Card>
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <HiOutlineSparkles className="h-5 w-5 text-yellow-500" />
            Email Details
          </h3>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Recipient Name *</label>
                <input
                  value={form.recipientName}
                  onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
                  className="input-field"
                  placeholder="John Smith"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Their Role</label>
                <input
                  value={form.recipientRole}
                  onChange={(e) => setForm({ ...form, recipientRole: e.target.value })}
                  className="input-field"
                  placeholder="Engineering Manager"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Company *</label>
              <input
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="input-field"
                placeholder="e.g., Google"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Purpose *</label>
              <select
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                className="input-field"
              >
                <option value="">Select purpose</option>
                <option value="internship">Internship Inquiry</option>
                <option value="referral">Referral Request</option>
                <option value="informational">Informational Interview</option>
                <option value="followup">Follow Up</option>
                <option value="networking">Networking</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tone</label>
              <div className="flex gap-2">
                {['professional', 'friendly', 'enthusiastic'].map((tone) => (
                  <button
                    key={tone}
                    onClick={() => setForm({ ...form, tone })}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      form.tone === tone
                        ? 'bg-campus-blue-100 text-campus-blue-700 border border-campus-blue-200'
                        : 'bg-gray-100 text-gray-600 border border-transparent hover:bg-gray-200'
                    }`}
                  >
                    {tone.charAt(0).toUpperCase() + tone.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Your Highlights</label>
              <textarea
                value={form.highlights}
                onChange={(e) => setForm({ ...form, highlights: e.target.value })}
                className="input-field"
                rows={3}
                placeholder="Key achievements, skills, or projects to mention..."
              />
            </div>

            <button
              onClick={handleGenerate}
              disabled={generateMutation.isPending}
              className="btn-primary w-full"
            >
              {generateMutation.isPending ? (
                'Generating...'
              ) : (
                <>
                  <HiOutlineSparkles className="h-4 w-4 mr-1.5" />
                  Generate Email
                </>
              )}
            </button>
          </div>
        </Card>

        {/* Preview */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <HiOutlineMail className="h-5 w-5 text-campus-blue-500" />
              Email Preview
            </h3>
            {generatedEmail && (
              <div className="flex items-center gap-2">
                <button onClick={handleGenerate} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                  <HiOutlineRefresh className="h-4 w-4" />
                </button>
                <button onClick={copyToClipboard} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                  <HiOutlineClipboardCopy className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {generatedEmail ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="p-4 rounded-lg bg-gray-50 border border-gray-200">
                <div className="mb-3 pb-3 border-b border-gray-200">
                  <p className="text-xs text-gray-500 mb-1">Subject</p>
                  <p className="text-sm font-medium text-gray-900">{generatedEmail.subject}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Body</p>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {generatedEmail.body}
                  </p>
                </div>
              </div>

              <button onClick={copyToClipboard} className="btn-secondary w-full">
                <HiOutlineClipboardCopy className="h-4 w-4 mr-1.5" />
                Copy to Clipboard
              </button>
            </motion.div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-16 w-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
                <HiOutlineMail className="h-8 w-8 text-gray-300" />
              </div>
              <p className="text-sm text-gray-500">Fill in the details and generate</p>
              <p className="text-xs text-gray-400 mt-1">Your AI-crafted email will appear here</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
