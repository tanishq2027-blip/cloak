import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  Key,
  CheckCircle2,
  History,
  Lock,
  RotateCcw,
  AlertTriangle,
  Cpu,
  Check,
  Trash2,
} from 'lucide-react';
import { SanitizationResult } from '@/types/audit';
import { CustomRule } from '@/types/rules';
import { AIActivityLogEntry, AIChatMessage, ProposedRule } from '@/types/ai';
import { cloakAIClient } from '@/ai/client';
import { Button } from '@/components/common/Button';
import { ChatMessageContent } from './ChatMessageContent';

export const WELCOME_CHAT_MESSAGE: AIChatMessage = {
  id: 'welcome',
  sender: 'assistant',
  text: `Hello! I am **CLOAK AI**, your client-side Privacy Intelligence Assistant.\n\n🔒 **Guaranteed Zero-PII Boundary**: I only receive sanitized text, entity counts, heatmaps, and rule schemas through a strict Zod validation guard. Your raw documents never leave your machine.\n\nHow can I help you? You can ask me to:\n- **Explain detections & heatmaps** (e.g., "Why is my document classified as high risk?")\n- **Reduce re-identification risk** (e.g., "How can I generalize indirect attributes?")\n- **Recommend redaction modes** for your sharing scenario\n- **Propose a custom rule** (e.g., "Write a regex for Employee IDs EMP-12345")`,
  timestamp: Date.now(),
};

export interface CloakAIPanelProps {
  result: SanitizationResult | null;
  customRules: CustomRule[];
  onApplyProposedRule: (rule: CustomRule) => void;
  aiLogs: AIActivityLogEntry[];
  onSaveAILog: (entry: AIActivityLogEntry) => void;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  messages?: AIChatMessage[];
  onMessagesChange?: React.Dispatch<React.SetStateAction<AIChatMessage[]>>;
  onResetChat?: () => void;
}

export const CloakAIPanel: React.FC<CloakAIPanelProps> = ({
  result,
  customRules,
  onApplyProposedRule,
  aiLogs,
  onSaveAILog,
  apiKey,
  onSaveApiKey,
  messages: controlledMessages,
  onMessagesChange,
  onResetChat,
}) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'logs'>('chat');
  const [inputPrompt, setInputPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [keyInput, setKeyInput] = useState(apiKey);
  const [isKeySaved, setIsKeySaved] = useState(Boolean(apiKey));
  const [showKeyEditor, setShowKeyEditor] = useState(!apiKey);
  const [selectedModel, setSelectedModel] = useState<string>(cloakAIClient.getSelectedModel());
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [testStatus, setTestStatus] = useState<{ success: boolean; message: string } | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const [internalMessages, setInternalMessages] = useState<AIChatMessage[]>([WELCOME_CHAT_MESSAGE]);
  const messages = controlledMessages ?? internalMessages;
  const setMessages = onMessagesChange ?? setInternalMessages;

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (apiKey) {
      setKeyInput(apiKey);
      setIsKeySaved(true);
      setShowKeyEditor(false);
      cloakAIClient.setApiKey(apiKey);
    } else {
      setIsKeySaved(false);
    }
  }, [apiKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    onSaveApiKey(trimmed);
    cloakAIClient.setApiKey(trimmed);
    setIsKeySaved(Boolean(trimmed));
    setShowKeyEditor(!trimmed);
    setTestStatus(null);
  };

  const handleModelChange = (model: string) => {
    setSelectedModel(model);
    cloakAIClient.setSelectedModel(model);
    setTestStatus(null);
  };

  const handleTestConnection = async () => {
    const activeKey = keyInput.trim() || apiKey.trim();
    if (!activeKey) {
      setShowKeyEditor(true);
      alert('Please enter a Google Gemini API Key first.');
      return;
    }
    setIsTestingKey(true);
    setTestStatus(null);
    cloakAIClient.setApiKey(activeKey);
    cloakAIClient.setSelectedModel(selectedModel);

    try {
      const res = await cloakAIClient.testConnection();
      setTestStatus({
        success: res.success,
        message: res.success ? `Connected: ${res.model}` : res.message,
      });
    } catch (err) {
      setTestStatus({
        success: false,
        message: err instanceof Error ? err.message : 'Connection test failed',
      });
    } finally {
      setIsTestingKey(false);
    }
  };

  const handleClearChat = () => {
    setLastFailedPrompt(null);
    if (onResetChat) {
      onResetChat();
    } else {
      setMessages([{ ...WELCOME_CHAT_MESSAGE, timestamp: Date.now() }]);
    }
  };

  const handleSendPrompt = async (promptToSend?: string) => {
    const prompt = (promptToSend || inputPrompt).trim();
    if (!prompt || isLoading) return;

    const effectiveKey = keyInput.trim() || apiKey.trim();
    if (!cloakAIClient.hasApiKey() && effectiveKey) {
      cloakAIClient.setApiKey(effectiveKey);
    }

    if (!cloakAIClient.hasApiKey()) {
      setShowKeyEditor(true);
      return;
    }

    const userMsg: AIChatMessage = {
      id: `msg_user_${Date.now()}`,
      sender: 'user',
      text: prompt,
      timestamp: Date.now(),
    };

    // Build recent multi-turn sanitized conversation history (exclude welcome & errors)
    const recentHistory = messages
      .filter((m) => m.id !== 'welcome' && !m.id.startsWith('msg_err_'))
      .slice(-8)
      .map((m) => ({
        role: m.sender,
        text: m.text.slice(0, 1800),
      }));

    setMessages((prev) => [...prev, userMsg]);
    setInputPrompt('');
    setIsLoading(true);
    setLastFailedPrompt(null);

    try {
      const categoryCounts: Record<string, number> = {};
      result?.entities.forEach((e) => {
        if (!e.excluded) {
          categoryCounts[e.category] = (categoryCounts[e.category] || 0) + 1;
        }
      });

      const sanitizedSnippet = result?.sanitizedText
        ? result.sanitizedText.slice(0, 800)
        : undefined;

      const heatmapSummary = result?.heatmap
        ? {
            overallRiskLevel: result.heatmap.overallRiskLevel,
            overallScore: result.heatmap.overallScore,
            severityCounts: result.heatmap.severityCounts,
            topRiskSections: result.heatmap.sections
              .filter((s) => s.entityCount > 0)
              .sort((a, b) => b.riskScore - a.riskScore)
              .slice(0, 5)
              .map((s) => ({
                title: s.title.slice(0, 100),
                riskLevel: s.riskLevel,
                entityCount: s.entityCount,
                rationale: s.rationale.slice(0, 220),
              })),
          }
        : undefined;

      const reidentificationSummary =
        result?.reidentificationPre && result?.reidentificationPost
          ? {
              preRiskLevel: result.reidentificationPre.riskLevel,
              postRiskLevel: result.reidentificationPost.riskLevel,
              combinationCount: result.reidentificationPost.combinationCount,
              findings: result.reidentificationPost.findings.slice(0, 8).map((f) => ({
                title: f.title.slice(0, 100),
                severity: f.severity,
                redactedEvidence: f.redactedEvidence.slice(0, 220),
                recommendation: f.recommendation.slice(0, 220),
              })),
            }
          : undefined;

      const assessmentSummary = result?.assessment
        ? {
            finalStatus: result.assessment.finalStatus,
            classificationReasons: result.assessment.classificationReasons.slice(0, 5),
            remainingDetectablePII: result.assessment.sanitizedSummary.remainingDetectablePII,
            remainingContextualFindings:
              result.assessment.sanitizedSummary.remainingContextualFindings,
            redactionRecommendations: result.assessment.redactionRecommendations.slice(0, 5),
          }
        : undefined;

      const aiResponse = await cloakAIClient.queryPrivacyIntelligence({
        userPrompt: prompt,
        conversationHistory: recentHistory,
        context: {
          activeRedactionMode: result?.redactionMode || 'full_mask',
          detectedCategoryCounts: categoryCounts,
          totalEntitiesDetected: result?.entities.filter((e) => !e.excluded).length || 0,
          sanitizedSnippet,
          verificationStatus: result?.verification.verifiedClean ? 'passed' : 'pending',
          activeCustomRuleNames: customRules.filter((r) => r.enabled).map((r) => r.name),
          heatmapSummary,
          reidentificationSummary,
          assessmentSummary,
        },
      });

      const assistantMsg: AIChatMessage = {
        id: `msg_ai_${Date.now()}`,
        sender: 'assistant',
        text: aiResponse.text,
        timestamp: Date.now(),
        proposedRule: aiResponse.proposedRule,
        modelUsed: aiResponse.modelUsed,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      const logEntry: AIActivityLogEntry = {
        id: `ai_log_${Date.now()}`,
        timestamp: Date.now(),
        userRequest: prompt,
        aiActionType: aiResponse.proposedRule
          ? 'propose_rule'
          : prompt.toLowerCase().includes('mode')
          ? 'recommend_mode'
          : prompt.toLowerCase().includes('why') || prompt.toLowerCase().includes('explain')
          ? 'explain_detection'
          : 'privacy_audit',
        status: aiResponse.proposedRule ? 'proposed' : 'completed',
        proposedRule: aiResponse.proposedRule,
        aiResponseSummary: aiResponse.text.slice(0, 150),
      };

      onSaveAILog(logEntry);
    } catch (err) {
      setLastFailedPrompt(prompt);
      const rawError = err instanceof Error ? err.message : 'Failed to query Gemini API';
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_err_${Date.now()}`,
          sender: 'assistant',
          text: `⚠️ Error: ${rawError}`,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveRule = (rule: ProposedRule) => {
    const newRule: CustomRule = {
      id: `rule_ai_${Date.now()}`,
      name: rule.name,
      description: rule.description,
      pattern: rule.pattern,
      category: 'custom',
      confidence: 'high',
      enabled: true,
      createdAt: Date.now(),
    };

    onApplyProposedRule(newRule);
    alert(`Custom rule "${rule.name}" approved and added to your active rules!`);
  };

  return (
    <div className="flex flex-col h-full bg-white border border-[#E5E2DC] rounded-lg overflow-hidden">
      {/* Header with Zero-PII Badge & Tab switcher */}
      <div className="px-6 py-3.5 border-b border-[#E5E2DC] bg-[#F3F1EC] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-[#FDF0EB] border border-[#C85A32]/20 flex items-center justify-center text-[#C85A32]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#1C1917] flex items-center gap-2">
              CLOAK AI | Privacy Intelligence
            </h2>
            <p className="text-xs text-[#57534E]">
              AI enhances privacy intelligence; it never touches raw sensitive data.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono font-semibold rounded-full bg-[#EDF5F0] text-[#3D7A5A] border border-[#3D7A5A]/20">
            <Lock className="w-3 h-3" />
            Zero-PII Guard Active
          </span>

          {messages.length > 1 && (
            <button
              type="button"
              onClick={handleClearChat}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-[#FAF9F6] text-[#57534E] hover:text-[#B9382C] border border-[#E5E2DC] text-xs transition-colors"
              title="Clear conversation history"
            >
              <Trash2 className="w-3 h-3" />
              <span>Reset Chat</span>
            </button>
          )}

          {/* Tab Switcher */}
          <div className="flex bg-white p-0.5 rounded-md border border-[#E5E2DC] text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`px-3 py-1 rounded transition-colors ${
                activeTab === 'chat'
                  ? 'bg-[#C85A32] text-white font-semibold'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Assistant
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`px-3 py-1 rounded transition-colors ${
                activeTab === 'logs'
                  ? 'bg-[#C85A32] text-white font-semibold'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              AI Activity Log ({aiLogs.length})
            </button>
          </div>
        </div>
      </div>

      {/* Model & API Key Configuration Strip */}
      <div className="px-6 py-2.5 bg-[#FAF9F6] border-b border-[#E5E2DC] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-[#57534E]">
            <Cpu className="w-3.5 h-3.5 text-[#C85A32]" />
            <span>Model:</span>
          </div>
          <select
            value={selectedModel}
            onChange={(e) => handleModelChange(e.target.value)}
            className="px-2.5 py-1 bg-white border border-[#E5E2DC] rounded-md text-xs text-[#1C1917] focus:outline-none focus:border-[#C85A32] cursor-pointer"
          >
            <option value="auto">Auto-Detect (Recommended: ListModels)</option>
            <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
            <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
            <option value="gemini-2.5-flash-lite">Gemini 2.5 Flash-Lite</option>
            <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
            <option value="gemini-1.5-flash">Gemini 1.5 Flash (Legacy)</option>
          </select>

          {testStatus && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono ${
                testStatus.success
                  ? 'bg-[#EDF5F0] text-[#3D7A5A] border border-[#3D7A5A]/20'
                  : 'bg-[#FCEEEC] text-[#B9382C] border border-[#B9382C]/20'
              }`}
            >
              {testStatus.success ? <Check className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
              {testStatus.message}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isKeySaved && !showKeyEditor ? (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[#57534E]">
                Key: ••••••••{keyInput.slice(-4) || 'Configured'}
              </span>
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTestingKey}
                className="px-2.5 py-1 rounded-md bg-white hover:bg-[#F3F1EC] text-[#1C1917] border border-[#E5E2DC] text-[11px] transition-colors btn-tactile"
              >
                {isTestingKey ? 'Testing...' : 'Test Connection'}
              </button>
              <button
                type="button"
                onClick={() => setShowKeyEditor(true)}
                className="text-[11px] text-[#C85A32] hover:underline font-medium"
              >
                Change Key
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowKeyEditor(true)}
              className="flex items-center gap-1 text-[11px] text-[#57534E] hover:text-[#1C1917]"
            >
              <Key className="w-3 h-3 text-[#C85A32]" />
              <span>Configure Gemini Key</span>
            </button>
          )}
        </div>
      </div>

      {/* API Key Editor Banner */}
      {showKeyEditor && (
        <form
          onSubmit={handleSaveKey}
          className="px-6 py-3 bg-[#FDF0EB] border-b border-[#C85A32]/20 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2 text-[#1C1917] font-medium">
            <Key className="w-4 h-4 text-[#C85A32] shrink-0" />
            <span>Google Gemini API Key:</span>
          </div>
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="AIzaSy..."
              className="flex-1 px-3 py-1.5 bg-white border border-[#E5E2DC] rounded-md text-xs text-[#1C1917] placeholder-[#57534E]/50 focus:outline-none focus:border-[#C85A32]"
            />
            <Button type="submit" variant="primary" size="sm">
              Save Key
            </Button>
            {isKeySaved && (
              <button
                type="button"
                onClick={() => setShowKeyEditor(false)}
                className="px-2.5 py-1 text-xs text-[#57534E] hover:text-[#1C1917]"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {/* Main Tab Content */}
      {activeTab === 'chat' ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white">
          {/* Chat Messages Log */}
          <div className="flex-1 min-h-0 p-5 overflow-y-auto space-y-4 custom-scrollbar">
            {messages.map((msg) => {
              const isError = msg.id.startsWith('msg_err_');
              const isUser = msg.sender === 'user';

              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div
                      className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 border ${
                        isError
                          ? 'bg-[#FCEEEC] border-[#B9382C]/20 text-[#B9382C]'
                          : 'bg-[#FDF0EB] border-[#C85A32]/20 text-[#C85A32]'
                      }`}
                    >
                      {isError ? <AlertTriangle className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                    </div>
                  )}

                  <div
                    className={`rounded-lg p-4 space-y-2.5 ${
                      isUser
                        ? 'bg-[#C85A32] text-white max-w-[80%]'
                        : isError
                        ? 'bg-[#FCEEEC] border border-[#B9382C]/20 text-[#1C1917] max-w-[85%]'
                        : 'bg-[#FAF9F6] border border-[#E5E2DC] text-[#1C1917] max-w-[85%]'
                    }`}
                  >
                    {isError ? (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-[#B9382C] font-semibold text-xs font-mono">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>Model Routing Notice</span>
                        </div>
                        <p className="text-[13px] text-[#1C1917] leading-relaxed">
                          {msg.text.replace(/^⚠️ Error: /, '')}
                        </p>
                        <div className="p-3 bg-white rounded-md border border-[#E5E2DC] text-xs text-[#57534E] space-y-1">
                          <p className="font-semibold text-[#1C1917]">Diagnostic Guidance:</p>
                          <p>
                            CLOAK automatically queries Google&apos;s <span className="font-mono text-[#3D7A5A]">ListModels</span> API for active models on your key. If you hit a rate limit or key error, click Test Connection above or switch to <span className="font-mono text-[#1C1917]">Auto-Detect</span>.
                          </p>
                        </div>
                        {lastFailedPrompt && (
                          <div className="pt-1 flex items-center gap-2">
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleSendPrompt(lastFailedPrompt)}
                              icon={<RotateCcw className="w-3.5 h-3.5" />}
                            >
                              Retry Request
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <ChatMessageContent content={msg.text} isUser={isUser} />
                    )}

                    {/* Proposed Rule Card (Approve & Apply) */}
                    {msg.proposedRule && (
                      <div className="mt-3 p-4 bg-white border border-[#E5E2DC] rounded-md space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono font-bold text-[#C85A32] uppercase tracking-wider">
                            Proposed Rule: {msg.proposedRule.name}
                          </span>
                          <span className="text-[10px] font-mono text-[#57534E]">Requires Approval</span>
                        </div>
                        <div className="p-2.5 bg-[#F3F1EC] rounded font-mono text-[#3D7A5A] text-xs border border-[#E5E2DC] overflow-x-auto">
                          /{msg.proposedRule.pattern}/g
                        </div>
                        <p className="text-xs text-[#57534E] leading-relaxed">
                          {msg.proposedRule.description}
                        </p>
                        <div className="flex justify-end pt-1">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleApproveRule(msg.proposedRule!)}
                            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          >
                            Approve & Apply Rule
                          </Button>
                        </div>
                      </div>
                    )}

                    <div
                      className={`text-[10px] font-mono pt-1 flex items-center justify-between gap-3 ${
                        isUser ? 'text-white/75' : 'text-[#57534E]/70'
                      }`}
                    >
                      <span>{msg.modelUsed ? msg.modelUsed : ''}</span>
                      <span>
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex gap-3 text-xs text-[#57534E]">
                <div className="w-7 h-7 rounded-md bg-[#FDF0EB] border border-[#C85A32]/20 flex items-center justify-center shrink-0 text-[#C85A32]">
                  <Sparkles className="w-3.5 h-3.5 animate-spin" />
                </div>
                <div className="p-3.5 bg-[#FAF9F6] rounded-lg border border-[#E5E2DC] flex items-center gap-2 text-[#1C1917] text-[13px]">
                  <span className="inline-block w-2 h-2 rounded-full bg-[#3D7A5A] animate-pulse" />
                  Analyzing sanitized metadata via Gemini...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Starter Prompts */}
          <div className="px-5 py-2.5 border-t border-[#E5E2DC] bg-[#FAF9F6] flex items-center gap-2 overflow-x-auto text-xs">
            <span className="text-[#57534E] shrink-0 text-xs flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#C85A32]" />
              Suggestions:
            </span>
            <button
              type="button"
              onClick={() =>
                handleSendPrompt('Why is my document classified at its current risk level, and which section has the most sensitive information?')
              }
              className="px-3 py-1 rounded-md bg-white hover:bg-[#F3F1EC] text-[#1C1917] shrink-0 border border-[#E5E2DC] text-xs transition-colors btn-tactile"
            >
              Why is risk high & top section?
            </button>
            <button
              type="button"
              onClick={() =>
                handleSendPrompt('How can I reduce re-identification risk in the sanitized output?')
              }
              className="px-3 py-1 rounded-md bg-white hover:bg-[#F3F1EC] text-[#1C1917] shrink-0 border border-[#E5E2DC] text-xs transition-colors btn-tactile"
            >
              Reduce re-identification risk
            </button>
            <button
              type="button"
              onClick={() =>
                handleSendPrompt('Compare the original and sanitized privacy assessments and recommend a safer redaction strategy.')
              }
              className="px-3 py-1 rounded-md bg-white hover:bg-[#F3F1EC] text-[#1C1917] shrink-0 border border-[#E5E2DC] text-xs transition-colors btn-tactile"
            >
              Compare assessments
            </button>
            <button
              type="button"
              onClick={() =>
                handleSendPrompt('Propose a custom detection rule for employee IDs formatted as EMP-12345.')
              }
              className="px-3 py-1 rounded-md bg-white hover:bg-[#F3F1EC] text-[#1C1917] shrink-0 border border-[#E5E2DC] text-xs transition-colors btn-tactile"
            >
              Propose EMP rule
            </button>
          </div>

          {/* Chat Input Bar */}
          <div className="p-4 border-t border-[#E5E2DC] bg-white">
            <div className="flex items-center gap-2.5">
              <input
                type="text"
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendPrompt()}
                placeholder="Ask CLOAK AI about detections, redaction modes, or request a custom rule..."
                className="flex-1 px-4 py-2.5 bg-[#F3F1EC] border border-[#E5E2DC] rounded-md text-[13px] text-[#1C1917] placeholder-[#57534E]/50 focus:outline-none focus:border-[#C85A32] transition-colors"
                disabled={isLoading}
              />
              <Button
                variant="primary"
                size="md"
                onClick={() => handleSendPrompt()}
                disabled={!inputPrompt.trim() || isLoading}
                loading={isLoading}
                icon={<Send className="w-3.5 h-3.5 stroke-[2.2]" />}
                className="px-5 py-2.5 font-semibold text-xs uppercase tracking-wider"
              >
                Send
              </Button>
            </div>
          </div>
        </div>
      ) : (
        /* AI Activity Log Table */
        <div className="flex-1 p-6 overflow-y-auto space-y-5 bg-white custom-scrollbar">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E2DC]">
            <div>
              <h3 className="text-lg font-semibold tracking-tight text-[#1C1917]">
                AI Interaction Audit Trail
              </h3>
              <p className="text-xs text-[#57534E] mt-0.5">
                Logged locally in IndexedDB. Original PII and unredacted documents are never recorded or transmitted.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-[#3D7A5A] px-2.5 py-0.5 bg-[#EDF5F0] border border-[#3D7A5A]/20 rounded-full">
              {aiLogs.length} Entries Logged
            </span>
          </div>

          {aiLogs.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-[#57534E]">
              <div className="w-10 h-10 rounded-md bg-[#F3F1EC] border border-[#E5E2DC] flex items-center justify-center mb-3">
                <History className="w-5 h-5 text-[#57534E]" />
              </div>
              <p className="text-sm font-medium text-[#1C1917]">No AI activity recorded yet</p>
              <p className="text-xs text-[#57534E] mt-1">
                Interact with the AI assistant above to generate verified audit logs.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[#E5E2DC]">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[#F3F1EC] text-[#57534E] border-b border-[#E5E2DC] text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Timestamp</th>
                    <th className="px-5 py-3 font-semibold">User Request</th>
                    <th className="px-5 py-3 font-semibold">Action Type</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2DC] text-[#1C1917]">
                  {aiLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="px-5 py-3 text-[#57534E] whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-5 py-3 text-[#1C1917] max-w-[280px] truncate font-sans">
                        {log.userRequest}
                      </td>
                      <td className="px-5 py-3 capitalize text-[#C85A32] whitespace-nowrap font-medium">
                        {log.aiActionType.replace('_', ' ')}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-[10px] text-[#3D7A5A] bg-[#EDF5F0] px-2.5 py-0.5 rounded-full border border-[#3D7A5A]/20 uppercase font-semibold tracking-wider">
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
