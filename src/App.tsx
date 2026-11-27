import React, { useState, useEffect } from 'react';
import { ThemeProvider } from '@/context/ThemeContext';
import { Header } from '@/components/layout/Header';
import { Sidebar, ActiveNavSection } from '@/components/layout/Sidebar';
import { LandingPage } from '@/components/landing/LandingPage';
import { ExpressDropzone } from '@/components/express/ExpressDropzone';
import { OverviewDashboard } from '@/components/dashboard/OverviewDashboard';
import { Workspace } from '@/components/workspace/Workspace';
import { DiffViewer } from '@/components/diff/DiffViewer';
import { PrivacyIntelligenceView } from '@/components/intelligence/PrivacyIntelligenceView';
import { PrivacyAuditView } from '@/components/audit/PrivacyAuditView';
import { CustomRuleBuilderView } from '@/components/rules/CustomRuleBuilderView';
import { CloakAIPanel, WELCOME_CHAT_MESSAGE } from '@/components/ai/CloakAIPanel';
import { SanitizationResult } from '@/types/audit';
import { CustomRule } from '@/types/rules';
import { AIActivityLogEntry, AIChatMessage } from '@/types/ai';
import { DocumentHistoryEntry } from '@/db/schema';
import {
  getAllDocumentHistory,
  saveDocumentHistory,
  clearDocumentHistory,
  getAllCustomRules,
  saveCustomRule,
  deleteCustomRule,
  getAllAILogs,
  saveAILog,
  getPreferences,
  savePreferences,
} from '@/db/repository';
import { cloakAIClient } from '@/ai/client';

const API_KEY_STORAGE_KEY = 'cloak-gemini-api-key';
const CHAT_SESSION_STORAGE_KEY = 'cloak-ai-chat-history';

function readStoredApiKey(): string {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function readStoredChatMessages(): AIChatMessage[] {
  try {
    const raw = sessionStorage.getItem(CHAT_SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [WELCOME_CHAT_MESSAGE];
}

export const AppContent: React.FC = () => {
  const [activeSection, setActiveSection] = useState<ActiveNavSection>('landing');
  const [currentResult, setCurrentResult] = useState<SanitizationResult | null>(null);
  const [customRules, setCustomRules] = useState<CustomRule[]>([]);
  const [history, setHistory] = useState<DocumentHistoryEntry[]>([]);
  const [aiLogs, setAiLogs] = useState<AIActivityLogEntry[]>([]);
  const [apiKey, setApiKey] = useState<string>(() => {
    const initial = readStoredApiKey();
    if (initial) cloakAIClient.setApiKey(initial);
    return initial;
  });
  const [aiMessages, setAiMessages] = useState<AIChatMessage[]>(readStoredChatMessages);

  // Persist chat turns in sessionStorage across tab switches and reloads
  useEffect(() => {
    try {
      sessionStorage.setItem(CHAT_SESSION_STORAGE_KEY, JSON.stringify(aiMessages.slice(-30)));
    } catch {
      // Ignore storage quota issues
    }
  }, [aiMessages]);

  // Initial load from IndexedDB
  useEffect(() => {
    async function loadInitialData() {
      try {
        const [loadedHistory, loadedRules, loadedLogs, prefs] = await Promise.all([
          getAllDocumentHistory(),
          getAllCustomRules(),
          getAllAILogs(),
          getPreferences(),
        ]);

        setHistory(loadedHistory);
        setCustomRules(loadedRules);
        setAiLogs(loadedLogs);
        if (prefs.geminiApiKey) {
          setApiKey(prefs.geminiApiKey);
          cloakAIClient.setApiKey(prefs.geminiApiKey);
          try {
            localStorage.setItem(API_KEY_STORAGE_KEY, prefs.geminiApiKey);
          } catch {
            // Ignore
          }
        }
      } catch (e) {
        console.warn('Failed to load initial data from IndexedDB:', e);
      }
    }
    loadInitialData();
  }, []);

  const handleSanitizationComplete = async (result: SanitizationResult) => {
    setCurrentResult(result);

    const categoriesMap: Record<string, number> = {};
    result.entities.forEach((e) => {
      if (!e.excluded) {
        categoriesMap[e.category] = (categoriesMap[e.category] || 0) + 1;
      }
    });

    const historyEntry: DocumentHistoryEntry = {
      id: result.id,
      documentHash: result.verification.documentHash,
      documentName: result.fileName || 'sanitized_document.txt',
      fileSizeBytes: result.fileSizeBytes,
      timestamp: result.createdAt,
      redactionMode: result.redactionMode,
      totalEntitiesDetected: result.entities.length,
      totalEntitiesSanitized: result.entities.filter((e) => !e.excluded).length,
      leaksRemaining: result.verification.totalRemainingMatches,
      verificationStatus: result.verification.verifiedClean ? 'passed' : 'failed',
      categories: categoriesMap as any,
      riskScorePre: result.verification.riskScorePre,
      riskScorePost: result.verification.riskScorePost,
    };

    await saveDocumentHistory(historyEntry);
    setHistory((prev) => [historyEntry, ...prev]);
  };

  const handleClearHistory = async () => {
    await clearDocumentHistory();
    setHistory([]);
  };

  const handleSaveRule = async (rule: CustomRule) => {
    await saveCustomRule(rule);
    setCustomRules((prev) => [...prev, rule]);
  };

  const handleDeleteRule = async (ruleId: string) => {
    await deleteCustomRule(ruleId);
    setCustomRules((prev) => prev.filter((r) => r.id !== ruleId));
  };

  const handleToggleRule = async (ruleId: string, enabled: boolean) => {
    const rule = customRules.find((r) => r.id === ruleId);
    if (rule) {
      const updated = { ...rule, enabled };
      await saveCustomRule(updated);
      setCustomRules((prev) => prev.map((r) => (r.id === ruleId ? updated : r)));
    }
  };

  const handleSaveAILog = async (entry: AIActivityLogEntry) => {
    await saveAILog(entry);
    setAiLogs((prev) => [entry, ...prev]);
  };

  const handleSaveApiKey = async (key: string) => {
    const trimmed = key.trim();
    setApiKey(trimmed);
    cloakAIClient.setApiKey(trimmed);
    try {
      if (trimmed) {
        localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
      } else {
        localStorage.removeItem(API_KEY_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
    await savePreferences({ geminiApiKey: trimmed });
  };

  const handleResetAIChat = () => {
    const fresh = [{ ...WELCOME_CHAT_MESSAGE, timestamp: Date.now() }];
    setAiMessages(fresh);
    try {
      sessionStorage.removeItem(CHAT_SESSION_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="relative min-h-screen bg-[#FAF9F6] text-[#1C1917] font-sans selection:bg-[#C85A32]/20 selection:text-[#1C1917] overflow-x-hidden">
      {/* View Router */}
      <div className="relative min-h-screen flex flex-col">
        {activeSection === 'landing' ? (
          <LandingPage
            onLaunchApp={(targetView) => setActiveSection(targetView || 'workspace')}
            customRules={customRules}
            onSanitizationComplete={handleSanitizationComplete}
            currentResult={currentResult}
          />
        ) : (
          <div className="min-h-screen flex flex-col">
            <Header
              activeView={activeSection}
              onSelectSection={setActiveSection}
              onGoToLanding={() => setActiveSection('landing')}
              currentResult={currentResult}
            />

            <div className="flex-1 flex overflow-hidden">
              <Sidebar
                activeSection={activeSection}
                onSelectSection={setActiveSection}
                detectedCount={currentResult?.entities.length || 0}
              />

              <main className="flex-1 px-4 py-3.5 overflow-hidden flex flex-col justify-start">
                <div className="w-full h-full flex flex-col">
                  {activeSection === 'express' && (
                    <div className="max-w-3xl mx-auto py-4 space-y-6 h-full overflow-y-auto custom-scrollbar w-full">
                      <div className="text-center space-y-1.5">
                        <h2 className="text-2xl font-semibold tracking-tight text-[#1C1917]">
                          Express Drop-to-Download
                        </h2>
                        <p className="text-sm text-[#57534E]">
                          Drop any document for instant local redaction, verification, and 1-click cloaked file export.
                        </p>
                      </div>

                      <ExpressDropzone
                        customRules={customRules}
                        onSanitizationComplete={handleSanitizationComplete}
                        onNavigateToView={(view) => setActiveSection(view)}
                        initialResult={currentResult}
                      />
                    </div>
                  )}

                  {activeSection === 'overview' && (
                    <div className="h-[calc(100vh-84px)] overflow-y-auto custom-scrollbar pr-0.5">
                      <OverviewDashboard
                        history={history}
                        onNewSanitization={() => setActiveSection('workspace')}
                        onClearHistory={handleClearHistory}
                        onNavigateToSection={(section) => setActiveSection(section)}
                        customRulesCount={customRules.filter((r) => r.enabled).length}
                      />
                    </div>
                  )}

                  {activeSection === 'workspace' && (
                    <Workspace
                      customRules={customRules}
                      onSanitizationComplete={handleSanitizationComplete}
                      onNavigateToDiff={() => setActiveSection('diff')}
                      onNavigateToAudit={() => setActiveSection('audit')}
                      onNavigateToIntelligence={() => setActiveSection('intelligence')}
                      currentResult={currentResult}
                    />
                  )}

                  {activeSection === 'intelligence' && (
                    <div className="h-[calc(100vh-84px)] overflow-y-auto custom-scrollbar pr-0.5">
                      <PrivacyIntelligenceView
                        result={currentResult}
                        onNavigateToWorkspace={() => setActiveSection('workspace')}
                        onNavigateToDiff={() => setActiveSection('diff')}
                        onNavigateToAI={() => setActiveSection('ai')}
                      />
                    </div>
                  )}

                  {activeSection === 'diff' && (
                    <div className="h-[calc(100vh-84px)] min-h-[540px] flex flex-col overflow-hidden">
                      <DiffViewer
                        result={currentResult}
                        onNavigateToWorkspace={() => setActiveSection('workspace')}
                      />
                    </div>
                  )}

                  {activeSection === 'audit' && (
                    <div className="h-[calc(100vh-84px)] overflow-y-auto custom-scrollbar pr-0.5">
                      <PrivacyAuditView
                        result={currentResult}
                        onNavigateToWorkspace={() => setActiveSection('workspace')}
                      />
                    </div>
                  )}

                  {activeSection === 'rules' && (
                    <div className="h-[calc(100vh-84px)] overflow-y-auto custom-scrollbar pr-0.5">
                      <CustomRuleBuilderView
                        customRules={customRules}
                        onSaveRule={handleSaveRule}
                        onDeleteRule={handleDeleteRule}
                        onToggleRule={handleToggleRule}
                      />
                    </div>
                  )}

                  {activeSection === 'ai' && (
                    <div className="h-[calc(100vh-84px)] min-h-[540px] flex flex-col overflow-hidden">
                      <CloakAIPanel
                        result={currentResult}
                        customRules={customRules}
                        onApplyProposedRule={handleSaveRule}
                        aiLogs={aiLogs}
                        onSaveAILog={handleSaveAILog}
                        apiKey={apiKey}
                        onSaveApiKey={handleSaveApiKey}
                        messages={aiMessages}
                        onMessagesChange={setAiMessages}
                        onResetChat={handleResetAIChat}
                      />
                    </div>
                  )}
                </div>
              </main>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
};

export default App;
