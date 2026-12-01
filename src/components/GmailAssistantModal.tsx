import React, { useState, useEffect, useCallback } from 'react';
import { useHospital } from '../context/HospitalContext';
import { getCachedAccessToken, setCachedAccessToken, auth } from '../firebase';
import { safeParseJson } from '../lib/http';
import { DispatchDraft } from '../types/hospital';
import { Button } from './ui/button';
import {
  Mail,
  Send,
  Inbox,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  X,
} from 'lucide-react';

interface GmailMessage {
  id: string;
  threadId: string;
  snippet?: string;
  subject?: string;
  from?: string;
  date?: string;
}

export const GmailAssistantModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  initialDraft?: DispatchDraft | null;
}> = ({ isOpen, onClose, initialDraft }) => {
  const { connectGmailAccess, isSigningIn, addToast } = useHospital();
  const [messages, setMessages] = useState<GmailMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'inbox' | 'compose'>('inbox');
  const [tokenVersion, setTokenVersion] = useState(0);

  // Compose state
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('Hospi-Chain Clinical Update & Prescription Notice');
  const [body, setBody] = useState(
    'Dear Patient,\n\nYour clinical consultation summary and verified prescription record have been updated on Hospi-Chain.\n\nPlease follow your attending physician’s isolation and medication schedule.\n\nRegards,\nHospi-Chain Clinical Care Team'
  );
  const [confirmingSend, setConfirmingSend] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Apply pre-filled referral/clinical alert draft when opened with context
  useEffect(() => {
    if (isOpen && initialDraft) {
      if (initialDraft.recipient) setRecipient(initialDraft.recipient);
      if (initialDraft.subject) setSubject(initialDraft.subject);
      if (initialDraft.body) setBody(initialDraft.body);
      setActiveTab('compose');
      setConfirmingSend(false);
    }
  }, [isOpen, initialDraft]);

  const accessToken = tokenVersion >= 0 ? getCachedAccessToken() : null;
  const isGoogleAuthed = !!auth.currentUser && !!accessToken;

  const fetchInbox = useCallback(async () => {
    const token = getCachedAccessToken();
    if (!token) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10',
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (res.status === 401 || res.status === 403) {
        setCachedAccessToken(null);
        setTokenVersion((v) => v + 1);
        throw new Error(
          'Gmail send & read permission is required. Click Authorize Gmail Access below and tick the Gmail checkboxes.'
        );
      }

      const parsed = await safeParseJson<{ messages?: { id: string; threadId: string }[] }>(
        res,
        `Unable to load inbox (${res.status})`
      );
      if (!parsed.ok || !parsed.data) {
        const msg = parsed.error || `Unable to load inbox (${res.status})`;
        if (msg.toLowerCase().includes('insufficient authentication scopes')) {
          setCachedAccessToken(null);
          setTokenVersion((v) => v + 1);
          throw new Error(
            'Gmail send & read permission is required. Click Authorize Gmail Access below and approve Gmail access.'
          );
        }
        throw new Error(msg);
      }
      const list = parsed.data.messages || [];

      const detailedMessages: GmailMessage[] = await Promise.all(
        list.map(async (msg: { id: string; threadId: string }) => {
          try {
            const detailRes = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
              {
                headers: { Authorization: `Bearer ${token}` },
              }
            );
            const detailParsed = await safeParseJson<any>(detailRes);
            const detail = detailParsed.data || {};
            const headers = detail.payload?.headers || [];
            const subjectHeader =
              headers.find((h: any) => h.name === 'Subject')?.value || '(No Subject)';
            const fromHeader =
              headers.find((h: any) => h.name === 'From')?.value || 'Unknown Sender';
            const dateHeader = headers.find((h: any) => h.name === 'Date')?.value || '';
            return {
              id: msg.id,
              threadId: msg.threadId,
              snippet: detail.snippet,
              subject: subjectHeader,
              from: fromHeader,
              date: dateHeader,
            };
          } catch {
            return { id: msg.id, threadId: msg.threadId, snippet: 'Unable to load preview.' };
          }
        })
      );

      setMessages(detailedMessages);
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to retrieve Gmail inbox messages.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && isGoogleAuthed) {
      fetchInbox();
    }
  }, [isOpen, isGoogleAuthed, fetchInbox]);

  const handleRequestSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient.trim() || !subject.trim() || !body.trim()) {
      addToast({
        type: 'error',
        title: 'Incomplete Dispatch',
        message: 'Please provide recipient email, subject, and message content.',
      });
      return;
    }
    setConfirmingSend(true);
  };

  const handleConfirmSend = async () => {
    const token = getCachedAccessToken();
    if (!token) {
      setConfirmingSend(false);
      setErrorMsg('Authorize Gmail access to dispatch clinical emails.');
      return;
    }

    setIsSending(true);
    setErrorMsg(null);
    try {
      const emailContent = [
        `To: ${recipient.trim()}`,
        `Subject: ${subject.trim()}`,
        'Content-Type: text/plain; charset="UTF-8"',
        '',
        body,
      ].join('\r\n');

      const encodedEmail = btoa(unescape(encodeURIComponent(emailContent)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const res = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ raw: encodedEmail }),
        }
      );

      if (res.status === 401 || res.status === 403) {
        setCachedAccessToken(null);
        setTokenVersion((v) => v + 1);
        setConfirmingSend(false);
        const scopeErr =
          'Gmail send permission was not granted on this session. Click Authorize Gmail Access to approve sending—your draft is saved.';
        setErrorMsg(scopeErr);
        throw new Error(scopeErr);
      }

      const parsed = await safeParseJson(res, 'Unable to send email via Gmail.');
      if (!parsed.ok) {
        const errText = parsed.error || 'Unable to send email via Gmail.';
        if (errText.toLowerCase().includes('insufficient authentication scopes')) {
          setCachedAccessToken(null);
          setTokenVersion((v) => v + 1);
          setConfirmingSend(false);
          setErrorMsg(
            'Gmail send permission is needed. Click Authorize Gmail Access below—your message draft is preserved.'
          );
          throw new Error('Gmail send permission is required.');
        }
        throw new Error(errText);
      }

      addToast({
        type: 'success',
        title: 'Clinical Dispatch Sent',
        message: `Email delivered to ${recipient.trim()}.`,
      });
      setConfirmingSend(false);
      setActiveTab('inbox');
      setRecipient('');
      fetchInbox();
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Dispatch Notice',
        message: err.message || 'Unable to send message.',
      });
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[86vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-400">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
                Clinical Dispatch
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Patient updates, prescription notices, and regional health bulletins via Gmail
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Clinical Dispatch"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {!isGoogleAuthed ? (
            <div className="text-center py-12 space-y-4">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-700 dark:text-teal-400">
                <Mail className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Connect Your Google Account
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  Sign in with Google to view your clinical correspondence inbox and send verified patient notifications directly through Gmail.
                </p>
              </div>
              <Button
                variant="primary"
                disabled={isSigningIn}
                onClick={async () => {
                  try {
                    const token = await connectGmailAccess();
                    if (token) {
                      setTokenVersion((v) => v + 1);
                      setErrorMsg(null);
                      addToast({
                        type: 'success',
                        title: 'Gmail Connected',
                        message: 'Gmail clinical dispatch is now authorized.',
                      });
                      fetchInbox();
                    }
                  } catch (e: any) {
                    setErrorMsg(
                      e?.message ||
                        'Unable to authorize Gmail access. Make sure your account is added as a test user on the OAuth consent screen.'
                    );
                  }
                }}
                className="gap-2"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{isSigningIn ? 'Connecting Gmail…' : 'Authorize Gmail Access'}</span>
              </Button>
              {errorMsg && (
                <div className="max-w-md mx-auto p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 text-left">
                  {errorMsg}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Segmented Tabs */}
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                  <button
                    onClick={() => {
                      setActiveTab('inbox');
                      setConfirmingSend(false);
                    }}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-2 cursor-pointer ${
                      activeTab === 'inbox'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Inbox className="h-3.5 w-3.5" />
                    <span>Inbox ({messages.length})</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('compose')}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-2 cursor-pointer ${
                      activeTab === 'compose'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Compose Dispatch</span>
                  </button>
                </div>

                {activeTab === 'inbox' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={fetchInbox}
                    disabled={isLoading}
                    className="gap-1.5"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </Button>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {activeTab === 'inbox' ? (
                <div className="space-y-2.5">
                  {isLoading && messages.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 dark:text-slate-400 text-sm">
                      Loading recent correspondence…
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 dark:text-slate-400 text-sm">
                      No messages found in inbox.
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {msg.subject || '(No Subject)'}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono shrink-0">
                            {msg.date ? new Date(msg.date).toLocaleDateString() : ''}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {msg.from}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 pt-0.5">
                          {msg.snippet}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <form onSubmit={handleRequestSend} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Recipient Email
                    </label>
                    <input
                      type="email"
                      value={recipient}
                      onChange={(e) => {
                        setRecipient(e.target.value);
                        setConfirmingSend(false);
                      }}
                      placeholder="patient@example.org"
                      required
                      className="w-full h-10 px-3.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => {
                        setSubject(e.target.value);
                        setConfirmingSend(false);
                      }}
                      required
                      className="w-full h-10 px-3.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Clinical Message
                    </label>
                    <textarea
                      rows={6}
                      value={body}
                      onChange={(e) => {
                        setBody(e.target.value);
                        setConfirmingSend(false);
                      }}
                      required
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600 leading-relaxed"
                    />
                  </div>

                  {confirmingSend ? (
                    <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs text-amber-900 dark:text-amber-200">
                        <span className="font-semibold">Confirm dispatch:</span> Send this email to{' '}
                        <span className="font-mono">{recipient}</span> via your connected Gmail account?
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmingSend(false)}
                          disabled={isSending}
                        >
                          Back
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={handleConfirmSend}
                          disabled={isSending}
                          className="gap-1.5"
                        >
                          {isSending ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          <span>Confirm & Send</span>
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setActiveTab('inbox')}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary" size="sm" className="gap-1.5">
                        <Send className="h-3.5 w-3.5" />
                        <span>Review & Send</span>
                      </Button>
                    </div>
                  )}
                </form>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{isGoogleAuthed ? 'Gmail connected' : 'Sign in required for Gmail'}</span>
          </span>
          <span>Hospi-Chain Clinical Communications</span>
        </div>
      </div>
    </div>
  );
};
