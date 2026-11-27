import React, { useState } from 'react';
import { Plus, Shield, Trash2, CheckCircle2, AlertTriangle, Play, Sparkles } from 'lucide-react';
import { CustomRule } from '@/types/rules';
import { ConfidenceScore } from '@/types/pii';
import { validateCustomRegex } from '@/core/detection/redos-guard';
import { Button } from '@/components/common/Button';

export interface CustomRuleBuilderViewProps {
  customRules: CustomRule[];
  onSaveRule: (rule: CustomRule) => void;
  onDeleteRule: (ruleId: string) => void;
  onToggleRule: (ruleId: string, enabled: boolean) => void;
}

export const CustomRuleBuilderView: React.FC<CustomRuleBuilderViewProps> = ({
  customRules,
  onSaveRule,
  onDeleteRule,
  onToggleRule,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [pattern, setPattern] = useState('');
  const [confidence, setConfidence] = useState<ConfidenceScore>('high');
  const [testInput, setTestInput] = useState('Incident ref EMP-94021 logged by user.');
  const [testResult, setTestResult] = useState<ReturnType<typeof validateCustomRegex> | null>(null);

  const handleTestRegex = () => {
    const res = validateCustomRegex(pattern, 'g', testInput);
    setTestResult(res);
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCustomRegex(pattern, 'g', testInput);
    if (!validation.valid) {
      setTestResult(validation);
      return;
    }

    const newRule: CustomRule = {
      id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      description: description.trim() || `Matches pattern /${pattern}/g`,
      pattern: pattern.trim(),
      category: 'custom',
      confidence,
      enabled: true,
      createdAt: Date.now(),
    };

    onSaveRule(newRule);
    setName('');
    setDescription('');
    setPattern('');
    setTestResult(null);
  };

  const sampleTemplates = [
    { name: 'Employee ID', pattern: 'EMP-\\d{4,6}', desc: 'Corporate employee code (e.g. EMP-94021)' },
    { name: 'Internal Project Tag', pattern: 'PRJ-[A-Z]{3}-\\d{3}', desc: 'Confidential project code (e.g. PRJ-SEC-001)' },
    { name: 'Passport Number', pattern: '[A-Z]{1}[0-9]{7}', desc: 'Standard passport number format' },
    { name: 'AWS Access Key ID', pattern: 'AKIA[0-9A-Z]{16}', desc: 'AWS IAM access key credentials' },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b border-[#E5E2DC]">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-mono tracking-wider text-[#C85A32] uppercase font-semibold">
              Organization Policies
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C1917]">
            Custom Regex Rule Builder
          </h1>
          <p className="text-sm text-[#57534E] mt-1 max-w-xl">
            Define, test, and enforce organization-specific identifiers with built-in ReDoS safety checks.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create Rule Form & Sandbox */}
        <div className="lg:col-span-2 space-y-6">
          <form
            onSubmit={handleCreateRule}
            className="bg-white border border-[#E5E2DC] rounded-lg p-6 space-y-5"
          >
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1C1917]">
              Define New Rule
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-mono text-[#57534E] block mb-1.5">Rule Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Employee ID"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#F3F1EC] border border-[#E5E2DC] rounded-md text-xs font-mono text-[#1C1917] placeholder-[#57534E]/50 focus:outline-none focus:border-[#C85A32] transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-mono text-[#57534E] block mb-1.5">Confidence Score</label>
                <select
                  value={confidence}
                  onChange={(e) => setConfidence(e.target.value as ConfidenceScore)}
                  className="w-full px-3.5 py-2 bg-[#F3F1EC] border border-[#E5E2DC] rounded-md text-xs font-mono text-[#1C1917] focus:outline-none focus:border-[#C85A32] transition-colors"
                >
                  <option value="high">High (Format strictly bounded)</option>
                  <option value="medium">Medium (Potential false positives)</option>
                  <option value="low">Low (Broad regex match)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-mono text-[#57534E] block mb-1.5">
                Regular Expression (Regex)
              </label>
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-mono text-[#57534E]">/</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. EMP-\\d{4,6}"
                  value={pattern}
                  onChange={(e) => {
                    setPattern(e.target.value);
                    setTestResult(null);
                  }}
                  className="flex-1 px-3.5 py-2 bg-[#F3F1EC] border border-[#E5E2DC] rounded-md text-xs font-mono text-[#1C1917] placeholder-[#57534E]/50 focus:outline-none focus:border-[#C85A32] transition-colors"
                />
                <span className="text-xs font-mono text-[#57534E]">/g</span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleTestRegex}
                  icon={<Play className="w-3.5 h-3.5 text-[#3D7A5A]" />}
                  className="text-xs font-mono bg-white"
                >
                  Test
                </Button>
              </div>
            </div>

            <div>
              <label className="text-xs font-mono text-[#57534E] block mb-1.5">Description / Reason</label>
              <input
                type="text"
                placeholder="e.g. Matches internal 5-digit employee identification number"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#F3F1EC] border border-[#E5E2DC] rounded-md text-xs font-mono text-[#1C1917] placeholder-[#57534E]/50 focus:outline-none focus:border-[#C85A32] transition-colors"
              />
            </div>

            {/* Test Sandbox Input */}
            <div className="p-4 bg-[#FAF9F6] rounded-md border border-[#E5E2DC] space-y-2.5">
              <label className="text-[11px] font-mono font-medium text-[#57534E] block">Sandbox Verification</label>
              <input
                type="text"
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E5E2DC] rounded-md text-xs font-mono text-[#1C1917] focus:outline-none focus:border-[#C85A32]"
              />

              {testResult && (
                <div
                  className={`p-3 rounded-md text-xs font-mono flex items-center justify-between ${
                    testResult.valid
                      ? 'bg-[#EDF5F0] text-[#3D7A5A] border border-[#3D7A5A]/20'
                      : 'bg-[#FCEEEC] text-[#B9382C] border border-[#B9382C]/20'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {testResult.valid ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {testResult.valid
                        ? `Valid & ReDoS-Safe. Matches found: ${testResult.sampleMatches?.length || 0}`
                        : testResult.error}
                    </span>
                  </div>
                  {testResult.sampleMatches && testResult.sampleMatches.length > 0 && (
                    <span className="font-bold text-[#1C1917]">
                      [{testResult.sampleMatches.join(', ')}]
                    </span>
                  )}
                </div>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={<Plus className="w-4 h-4 stroke-[2.2]" />}
              className="w-full justify-center py-2.5 text-xs uppercase font-semibold tracking-wider"
            >
              Save Custom Rule
            </Button>
          </form>

          {/* Quick Template Starters */}
          <div className="bg-white border border-[#E5E2DC] rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-[#1C1917]">
              <Sparkles className="w-4 h-4 text-[#C85A32]" />
              <span>Recommended Templates</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {sampleTemplates.map((tmpl) => (
                <button
                  key={tmpl.name}
                  type="button"
                  onClick={() => {
                    setName(tmpl.name);
                    setPattern(tmpl.pattern);
                    setDescription(tmpl.desc);
                  }}
                  className="p-4 text-left bg-[#FAF9F6] hover:bg-[#F3F1EC] border border-[#E5E2DC] hover:border-[#D1CCC2] rounded-lg btn-tactile transition-colors"
                >
                  <div className="text-xs font-mono font-bold text-[#1C1917]">{tmpl.name}</div>
                  <div className="text-[11px] font-mono text-[#C85A32] mt-1">/{tmpl.pattern}/g</div>
                  <div className="text-xs text-[#57534E] mt-1">{tmpl.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Active Rules List */}
        <div className="bg-white border border-[#E5E2DC] rounded-lg p-6 flex flex-col space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E2DC]">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1C1917]">
              Active Rules ({customRules.length})
            </span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto custom-scrollbar">
            {customRules.length === 0 ? (
              <div className="h-60 flex flex-col items-center justify-center text-center p-6 text-[#57534E]">
                <Shield className="w-8 h-8 text-[#D1CCC2] mb-2" />
                <p className="text-xs font-mono font-medium text-[#1C1917]">No custom rules yet</p>
                <p className="text-xs text-[#57534E] mt-1">
                  Create a rule or select a recommended template.
                </p>
              </div>
            ) : (
              customRules.map((rule) => (
                <div
                  key={rule.id}
                  className={`p-3.5 rounded-lg border transition-colors ${
                    rule.enabled
                      ? 'bg-[#FAF9F6] border-[#E5E2DC]'
                      : 'opacity-50 bg-[#F3F1EC] border-[#E5E2DC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-mono font-bold text-[#1C1917]">{rule.name}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) => onToggleRule(rule.id, e.target.checked)}
                        className="rounded border-[#D1CCC2] text-[#C85A32] focus:ring-[#C85A32]"
                        title="Toggle rule active state"
                      />
                      <button
                        type="button"
                        onClick={() => onDeleteRule(rule.id)}
                        className="p-1 text-[#57534E] hover:text-[#B9382C] btn-tactile rounded transition-colors"
                        title="Delete rule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="font-mono text-xs text-[#3D7A5A] bg-white px-2.5 py-1 rounded border border-[#E5E2DC] truncate">
                    /{rule.pattern}/g
                  </div>

                  <p className="text-xs text-[#57534E] mt-2">{rule.description}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
