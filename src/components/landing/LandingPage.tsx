import React, { useState } from 'react';
import { motion, MotionConfig, AnimatePresence } from 'framer-motion';
import {
  Shield,
  ArrowRight,
  Cpu,
  Lock,
  GitCompare,
  FileCheck2,
  Sparkles,
  Zap,
  CheckCircle,
  Download,
  Flame,
  Users,
  Languages,
  ShieldAlert,
} from 'lucide-react';
import { ExpressDropzone } from '@/components/express/ExpressDropzone';
import { CustomRule } from '@/types/rules';
import { SanitizationResult } from '@/types/audit';

export interface LandingPageProps {
  onLaunchApp: (
    initialSection?: 'workspace' | 'diff' | 'audit' | 'ai' | 'overview' | 'intelligence'
  ) => void;
  customRules: CustomRule[];
  onSanitizationComplete: (result: SanitizationResult) => void;
  currentResult: SanitizationResult | null;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const LandingPage: React.FC<LandingPageProps> = ({
  onLaunchApp,
  customRules,
  onSanitizationComplete,
  currentResult,
}) => {
  const [spotlightTab, setSpotlightTab] = useState<'heatmap' | 'reid' | 'context'>('heatmap');

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917]">
        {/* 1. Crisp Cloudflare-Style Top Navbar */}
        <header className="sticky top-0 z-40 bg-white border-b border-[#E5E2DC]">
          <nav className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            {/* Brand */}
            <div
              className="flex items-center gap-2.5 cursor-pointer"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              <div className="w-8 h-8 rounded-md bg-[#C85A32] flex items-center justify-center text-white">
                <Shield className="w-4 h-4 stroke-[2.2]" />
              </div>
              <span className="text-lg font-semibold tracking-tight text-[#1C1917]">
                CLOAK
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EDF5F0] text-[#3D7A5A] border border-[#3D7A5A]/20 text-[11px] font-mono font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-[#3D7A5A]" />
                100% Local
              </span>
            </div>

            {/* Center Anchor Links */}
            <div className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]">
              <button
                type="button"
                onClick={() => scrollToSection('intelligence-spotlight')}
                className="hover:text-[#1C1917] transition-colors"
              >
                Privacy Intelligence
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="hover:text-[#1C1917] transition-colors"
              >
                Features
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('how-it-works')}
                className="hover:text-[#1C1917] transition-colors"
              >
                Pipeline
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('architecture')}
                className="hover:text-[#1C1917] transition-colors"
              >
                Zero-Server Guarantee
              </button>
            </div>

            {/* Right CTA */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onLaunchApp('overview')}
                className="hidden sm:inline-flex px-3.5 py-2 rounded-md text-sm font-medium text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3F1EC] transition-colors"
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => onLaunchApp('workspace')}
                className="px-4 py-2 rounded-md bg-[#C85A32] hover:bg-[#B24C26] text-white text-sm font-semibold btn-tactile flex items-center gap-1.5"
              >
                <span>Launch App</span>
                <ArrowRight className="w-4 h-4 stroke-[2.2]" />
              </button>
            </div>
          </nav>
        </header>

        {/* 2. Hero Section */}
        <section className="max-w-5xl mx-auto px-6 pt-14 pb-12 text-center space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EDF5F0] border border-[#3D7A5A]/20 text-xs font-mono font-medium text-[#3D7A5A]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#3D7A5A]" />
            <span>LOCAL NER • RISK HEATMAP • RE-IDENTIFICATION ANALYZER</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05, ease: EASE_OUT_EXPO }}
            className="text-4xl sm:text-5xl md:text-6xl font-semibold tracking-tight text-[#1C1917] leading-[1.12]"
          >
            Your data. Your device.<br />
            <span className="text-[#C85A32]">Your privacy.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.1, ease: EASE_OUT_EXPO }}
            className="text-base md:text-lg text-[#57534E] max-w-2xl mx-auto leading-relaxed"
          >
            Detect direct & contextual PII across English, Hindi, and Hinglish, map section-level risk heatmaps, analyze indirect re-identification risks, and sanitize 100% inside your browser memory.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.14, ease: EASE_OUT_EXPO }}
            className="flex flex-wrap items-center justify-center gap-3 pt-1"
          >
            <button
              type="button"
              onClick={() => scrollToSection('express-drop')}
              className="px-5 py-2.5 rounded-md bg-[#C85A32] hover:bg-[#B24C26] text-white text-sm font-semibold btn-tactile flex items-center gap-2"
            >
              <Zap className="w-4 h-4 stroke-[2.2]" />
              <span>Quick Sanitize</span>
            </button>

            <button
              type="button"
              onClick={() => onLaunchApp('workspace')}
              className="px-5 py-2.5 rounded-md bg-white hover:bg-[#F3F1EC] text-[#1C1917] text-sm font-medium border border-[#E5E2DC] hover:border-[#D1CCC2] btn-tactile flex items-center gap-2"
            >
              <span>Open Full Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onLaunchApp('intelligence')}
              className="px-4 py-2.5 rounded-md bg-[#F3F1EC] hover:bg-[#E5E2DC] text-[#1C1917] text-sm font-medium border border-[#E5E2DC] btn-tactile flex items-center gap-1.5"
            >
              <Flame className="w-4 h-4 text-[#C85A32]" />
              <span>Risk & Heatmap</span>
            </button>
          </motion.div>

          {/* Embedded Express Dropzone Preview */}
          <motion.div
            id="express-drop"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.18, ease: EASE_OUT_EXPO }}
            className="pt-8 max-w-3xl mx-auto text-left"
          >
            <div className="flex items-center justify-between px-1 mb-2.5">
              <span className="text-xs font-mono font-semibold text-[#57534E] uppercase tracking-wider flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#C85A32]" />
                Express Drop-to-Download Mode
              </span>
              <span className="text-xs text-[#57534E]">
                Drop any document below to sanitize & download immediately
              </span>
            </div>

            <ExpressDropzone
              customRules={customRules}
              onSanitizationComplete={onSanitizationComplete}
              onNavigateToView={(view) => onLaunchApp(view)}
              initialResult={currentResult}
            />
          </motion.div>
        </section>

        {/* 3. Interactive Privacy Intelligence Spotlight */}
        <section
          id="intelligence-spotlight"
          className="max-w-6xl mx-auto px-6 py-14 border-t border-[#E5E2DC]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-[#C85A32] font-semibold">
                Advanced Privacy Intelligence
              </span>
              <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#1C1917] mt-1">
                Beyond Regex: Context, Heatmaps & Re-identification
              </h2>
            </div>

            {/* Interactive Module Switcher */}
            <div className="flex bg-[#F3F1EC] p-1 rounded-md border border-[#E5E2DC] text-xs font-medium shrink-0">
              <button
                type="button"
                onClick={() => setSpotlightTab('heatmap')}
                className={`px-3 py-1.5 rounded flex items-center gap-1.5 transition-colors ${
                  spotlightTab === 'heatmap'
                    ? 'bg-white text-[#1C1917] font-semibold border border-[#E5E2DC] shadow-card'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-[#C85A32]" />
                <span>Risk Heatmap</span>
              </button>
              <button
                type="button"
                onClick={() => setSpotlightTab('reid')}
                className={`px-3 py-1.5 rounded flex items-center gap-1.5 transition-colors ${
                  spotlightTab === 'reid'
                    ? 'bg-white text-[#1C1917] font-semibold border border-[#E5E2DC] shadow-card'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-[#C85A32]" />
                <span>Re-id Analyzer</span>
              </button>
              <button
                type="button"
                onClick={() => setSpotlightTab('context')}
                className={`px-3 py-1.5 rounded flex items-center gap-1.5 transition-colors ${
                  spotlightTab === 'context'
                    ? 'bg-white text-[#1C1917] font-semibold border border-[#E5E2DC] shadow-card'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Languages className="w-3.5 h-3.5 text-[#3D7A5A]" />
                <span>Context NER</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E5E2DC] rounded-lg p-6 min-h-[220px]">
            <AnimatePresence mode="wait">
              {spotlightTab === 'heatmap' && (
                <motion.div
                  key="heatmap"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                >
                  <div className="lg:col-span-5 space-y-2.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-[#FCEEEC] text-[#B9382C] border border-[#B9382C]/25 font-semibold">
                      Section-Level Deterministic Scoring
                    </span>
                    <h3 className="text-xl font-semibold text-[#1C1917]">
                      Pinpoint High-Concentration Privacy Hotspots
                    </h3>
                    <p className="text-sm text-[#57534E] leading-relaxed">
                      Documents are automatically segmented into logical sections and scored across 7 categories (Identity, Financial, Contact, Location, Employment, Personal, General) with clear explanations—zero arbitrary percentages.
                    </p>
                  </div>

                  <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { sec: 'Sec 1', title: 'Identity & KYC', level: 'CRITICAL', pts: '34 pts', items: '4 PII', cls: 'bg-[#FCEEEC] border-[#B9382C]/35 text-[#B9382C]' },
                      { sec: 'Sec 2', title: 'Contact & IP Logs', level: 'HIGH', pts: '18 pts', items: '3 PII', cls: 'bg-[#FDF0EB] border-[#C85A32]/35 text-[#C85A32]' },
                      { sec: 'Sec 3', title: 'HR & Employment', level: 'MEDIUM', pts: '9 pts', items: '2 PII', cls: 'bg-[#FDF6E9] border-[#B4690E]/35 text-[#B4690E]' },
                      { sec: 'Sec 4', title: 'General Notes', level: 'LOW', pts: '0 pts', items: '0 PII', cls: 'bg-[#EDF5F0] border-[#3D7A5A]/30 text-[#3D7A5A]' },
                    ].map((b) => (
                      <div key={b.sec} className={`p-3 rounded-md border space-y-1.5 ${b.cls}`}>
                        <div className="flex items-center justify-between text-[10px] font-mono font-bold">
                          <span>{b.sec}</span>
                          <span>{b.level}</span>
                        </div>
                        <div className="text-xs font-semibold text-[#1C1917]">{b.title}</div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-[#57534E] pt-1">
                          <span>{b.items}</span>
                          <span>{b.pts}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {spotlightTab === 'reid' && (
                <motion.div
                  key="reid"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                >
                  <div className="lg:col-span-5 space-y-2.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-[#FDF6E9] text-[#B4690E] border border-[#B4690E]/25 font-semibold">
                      Indirect Linkage Detection
                    </span>
                    <h3 className="text-xl font-semibold text-[#1C1917]">
                      Catch Quasi-Identifier Risks After Names Are Masked
                    </h3>
                    <p className="text-sm text-[#57534E] leading-relaxed">
                      Even when regex returns zero matches, attributes like <span className="font-mono text-xs text-[#1C1917]">"19-year-old from a small village"</span> or <span className="font-mono text-xs text-[#1C1917]">"only neurosurgeon in a small town"</span> can indirectly identify individuals. CLOAK flags these before-and-after sanitization.
                    </p>
                  </div>

                  <div className="lg:col-span-7 space-y-2.5 text-xs">
                    {[
                      {
                        title: 'Age + Specific Location Combination',
                        ev: '19-year-old from a small village',
                        rec: 'Generalize location to city/state level and use an age bracket.',
                      },
                      {
                        title: 'Employer + Distinct Job Title',
                        ev: 'CEO of a small startup',
                        rec: 'Replace executive designation with broader role category.',
                      },
                    ].map((f) => (
                      <div key={f.title} className="p-3 bg-[#FAF9F6] border border-[#E5E2DC] rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[#1C1917] flex items-center gap-1.5">
                            <ShieldAlert className="w-3.5 h-3.5 text-[#B9382C]" />
                            {f.title}
                          </div>
                          <div className="font-mono text-[11px] text-[#57534E] mt-0.5">
                            Evidence: "{f.ev}"
                          </div>
                        </div>
                        <div className="px-2.5 py-1 rounded bg-[#EDF5F0] border border-[#3D7A5A]/20 text-[#3D7A5A] text-[11px] shrink-0">
                          {f.rec}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {spotlightTab === 'context' && (
                <motion.div
                  key="context"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                >
                  <div className="lg:col-span-5 space-y-2.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-[#EDF5F0] text-[#3D7A5A] border border-[#3D7A5A]/25 font-semibold">
                      English • Hindi • Hinglish
                    </span>
                    <h3 className="text-xl font-semibold text-[#1C1917]">
                      Local Multi-Language Contextual NER
                    </h3>
                    <p className="text-sm text-[#57534E] leading-relaxed">
                      Identifies names, addresses, organizations, DOBs, medical diagnoses, family members, passports, employee IDs, and educational details locally—without sending raw text to external LLMs.
                    </p>
                  </div>

                  <div className="lg:col-span-7 p-4 bg-[#FAF9F6] border border-[#E5E2DC] rounded-md font-mono text-xs space-y-2.5">
                    <div className="text-[#57534E] text-[11px]">Input (Hinglish & English):</div>
                    <div className="p-2.5 bg-white border border-[#E5E2DC] rounded text-[#1C1917]">
                      "Mera naam Rahul hai aur mera mobile number 9876543210 hai. Diagnosed with diabetes, studying at XYZ College."
                    </div>
                    <div className="text-[#3D7A5A] text-[11px]">Sanitized Output (100% Local):</div>
                    <div className="p-2.5 bg-[#EDF5F0]/60 border border-[#3D7A5A]/20 rounded text-[#1C1917]">
                      "Mera naam <span className="font-bold text-[#C85A32]">[PERSON]</span> hai aur mera mobile number <span className="font-bold text-[#C85A32]">[PHONE_REDACTED]</span> hai. Diagnosed with <span className="font-bold text-[#C85A32]">[MEDICAL_INFO]</span>, studying at <span className="font-bold text-[#C85A32]">[EDUCATION]</span>."
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* 4. Feature Grid */}
        <section id="features" className="max-w-6xl mx-auto px-6 py-14 border-t border-[#E5E2DC] space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1917]">
              Enterprise Privacy Architecture
            </h2>
            <p className="text-sm md:text-base text-[#57534E] max-w-2xl mx-auto">
              Mathematical checksums, local contextual NER, section risk heatmaps, and indirect re-identification checks inside an isolated Web Worker sandbox.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                icon: Lock,
                tint: 'bg-[#FDF0EB] border-[#C85A32]/20 text-[#C85A32]',
                title: 'Zero-Server Guarantee',
                desc: 'All detection, risk analysis, and redaction execute inside dedicated browser Web Workers. Works 100% offline with zero network uploads.',
                badge: 'Offline-First Invariant',
              },
              {
                icon: Cpu,
                tint: 'bg-[#EDF5F0] border-[#3D7A5A]/20 text-[#3D7A5A]',
                title: 'Deterministic Checksums',
                desc: 'Zero false positives on random digits. Verhoeff D10 for Aadhaar, Luhn Mod-10 for Payment Cards, PAN entity validation, and RFC IPv4/IPv6.',
                badge: 'Luhn & Verhoeff Verified',
              },
              {
                icon: Languages,
                tint: 'bg-[#FDF0EB] border-[#C85A32]/20 text-[#C85A32]',
                title: 'Context-Aware Multi-Language NER',
                desc: 'Detects Person Names, Addresses, Companies, DOB, Medical Info, Family Info, Passport, Employee ID, and Education across English, Hindi & Hinglish.',
                badge: 'EN / HI / Hinglish Support',
              },
              {
                icon: Flame,
                tint: 'bg-[#FCEEEC] border-[#B9382C]/20 text-[#B9382C]',
                title: 'Privacy Risk Heatmap',
                desc: 'Segments documents logically and scores Critical, High, Medium, and Low privacy hotspots with click-to-navigate section inspection.',
                badge: 'Documented Risk Scoring',
              },
              {
                icon: Users,
                tint: 'bg-[#FDF6E9] border-[#B4690E]/20 text-[#B4690E]',
                title: 'Re-identification Risk Analyzer',
                desc: 'Flags indirect quasi-identifier combinations (Age + Location, Employer + Title, Rare Occupation) both before and after redaction.',
                badge: 'Pre & Post Generalization',
              },
              {
                icon: Sparkles,
                tint: 'bg-[#EDF5F0] border-[#3D7A5A]/20 text-[#3D7A5A]',
                title: 'Unified Assessment & CLOAK AI',
                desc: 'Grades LOW / MODERATE / HIGH residual risk honestly and connects sanitized metadata to Gemini via a strict Zod zero-PII boundary.',
                badge: 'Zod Egress Barrier Guard',
              },
            ].map((card, idx) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.3, delay: idx * 0.04, ease: EASE_OUT_EXPO }}
                  className="bg-white border border-[#E5E2DC] hover:border-[#D1CCC2] rounded-lg p-6 space-y-3 transition-colors"
                >
                  <div className={`w-10 h-10 rounded-md border flex items-center justify-center ${card.tint}`}>
                    <Icon className="w-5 h-5 stroke-[2]" />
                  </div>
                  <h3 className="text-base font-semibold tracking-tight text-[#1C1917]">
                    {card.title}
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">{card.desc}</p>
                  <div className="pt-1.5 text-xs font-mono text-[#3D7A5A] flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{card.badge}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* 5. 6-Stage Privacy Intelligence Pipeline */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-14 border-t border-[#E5E2DC]">
          <div className="text-center space-y-2 mb-10">
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#1C1917]">
              End-to-End Privacy Pipeline
            </h2>
            <p className="text-sm text-[#57534E]">
              DETECT → CLASSIFY → ANALYZE → SANITIZE → VERIFY → REPORT
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                step: '01',
                title: 'Detect (Pattern + Local NER)',
                desc: 'Parallel regex, checksum validation, custom ReDoS-safe rules, and local English/Hindi/Hinglish contextual NER.',
                accent: 'text-[#C85A32]',
              },
              {
                step: '02',
                title: 'Classify & Resolve Overlaps',
                desc: 'Assigns evidence-based confidence (High/Medium/Low) and merges overlapping spans without duplicate flags.',
                accent: 'text-[#3D7A5A]',
              },
              {
                step: '03',
                title: 'Analyze Heatmap & Re-id Risk',
                desc: 'Scores section concentrations and catches indirect quasi-identifier combinations before any export.',
                accent: 'text-[#C85A32]',
              },
              {
                step: '04',
                title: 'Sanitize (3 Redaction Modes)',
                desc: 'Applies Full Mask ([PERSON]), Partial Mask, or consistent Pseudonymization ([PERSON_001]) in memory.',
                accent: 'text-[#3D7A5A]',
              },
              {
                step: '05',
                title: 'Verify & Recalculate Residual Risk',
                desc: 'Second-pass scan checks zero remaining PII and recalculates contextual and re-identification risk honestly.',
                accent: 'text-[#C85A32]',
              },
              {
                step: '06',
                title: 'Report & Cloaked Export',
                desc: 'Download filename_cloaked.txt/.csv/.json, inspect synchronized diffs, or export the compliance certificate.',
                accent: 'text-[#3D7A5A]',
              },
            ].map((item, idx) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.28, delay: idx * 0.04, ease: EASE_OUT_EXPO }}
                className="bg-white border border-[#E5E2DC] rounded-lg p-5 space-y-2"
              >
                <span className={`text-xl font-mono font-semibold ${item.accent}`}>{item.step}</span>
                <h3 className="text-sm font-semibold text-[#1C1917]">{item.title}</h3>
                <p className="text-xs text-[#57534E] leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* 6. Zero-Server Guarantee & Security Invariant */}
        <section id="architecture" className="max-w-4xl mx-auto px-6 py-14 text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
            className="bg-white border border-[#E5E2DC] rounded-lg p-8 md:p-10 space-y-5 shadow-card"
          >
            <div className="w-12 h-12 rounded-md bg-[#EDF5F0] border border-[#3D7A5A]/20 flex items-center justify-center text-[#3D7A5A] mx-auto">
              <Shield className="w-6 h-6 stroke-[2.2]" />
            </div>

            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#1C1917]">
              No Backend. No Server. No Telemetry.
            </h2>

            <p className="text-sm md:text-base text-[#57534E] leading-relaxed max-w-xl mx-auto">
              CLOAK has no user login, no backend server, and no cloud database. All custom rules, heatmaps, and sanitization histories run locally in Web Workers and persist only in your browser&apos;s IndexedDB.
            </p>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onLaunchApp('workspace')}
                className="px-6 py-2.5 rounded-md bg-[#C85A32] hover:bg-[#B24C26] text-white text-sm font-semibold btn-tactile flex items-center gap-2"
              >
                <span>Open Full Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onLaunchApp('intelligence')}
                className="px-5 py-2.5 rounded-md bg-[#F3F1EC] hover:bg-[#E5E2DC] text-[#1C1917] text-sm font-medium border border-[#E5E2DC] btn-tactile flex items-center gap-2"
              >
                <GitCompare className="w-4 h-4 text-[#C85A32]" />
                <span>Explore Risk & Heatmap</span>
              </button>
            </div>
          </motion.div>
        </section>

        {/* 7. Clean Footer */}
        <footer className="border-t border-[#E5E2DC] bg-white py-8 px-6">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <span className="text-lg font-semibold tracking-tight text-[#1C1917]">
                CLOAK
              </span>
              <span className="text-xs text-[#57534E]">
                Intelligent Data Sanitization & Privacy Platform
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#57534E]">
              <span className="flex items-center gap-1">
                <Download className="w-3.5 h-3.5 text-[#C85A32]" />
                Cloaked Exports
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <FileCheck2 className="w-3.5 h-3.5 text-[#3D7A5A]" />
                IndexedDB Local Storage
              </span>
              <span>•</span>
              <span>Zero-PII AI Boundary</span>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
};
