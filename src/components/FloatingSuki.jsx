import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import useAppStore from '../store/useAppStore';
import { 
  generateCompanionChat,
  extractMemexCard,
  extractMemexCardWithMultimodal
} from '../utils/ai';
import { 
  Send, X, Mic, MicOff, Trash2, 
  Sparkles, MessageCircle, Plus
} from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer';

export default function FloatingSuki() {
  const location = useLocation();
  const { 
    memexChats, addMemexChat, clearMemexChats,
    memexCompanion, sukiKnowledge, memexCards,
    geminiKey, groqKey, openAiKey,
    aiProvider, aiModel, addMemexCard,
    habits, activityLog, updateMemexCard, deleteMemexCard, financialEntries,
    financialBudgets, financialGoals, recurringBills, debts, wallets,
    setFinancialBudgets, addFinancialGoal, updateFinancialGoal, deleteFinancialGoal,
    addRecurringBill, updateRecurringBill, deleteRecurringBill,
    addDebt, updateDebt, deleteDebt,
    addWallet, updateWallet, deleteWallet,
    addFinancialEntry, deleteFinancialEntry
  } = useAppStore();

  const getApiKey = () => {
    if (aiProvider === 'gemini') return geminiKey;
    if (aiProvider === 'groq') return groqKey;
    if (aiProvider === 'openai') return openAiKey;
    return geminiKey;
  };

  const formatChatTime = (isoStr) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const dayName = days[d.getDay()];
    const timeStr = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

    if (sameDay) {
      return `Hari Ini, ${timeStr}`;
    }
    
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const sameYesterday = d.toDateString() === yesterday.toDateString();
    if (sameYesterday) {
      return `Kemarin, ${timeStr}`;
    }

    const diffTime = Math.abs(now - d);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays < 7) {
      return `${dayName}, ${timeStr}`;
    }

    const dateStr = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
    return `${dateStr}, ${timeStr}`;
  };

  const [isOpen, setIsOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showAttentionDot, setShowAttentionDot] = useState(false);
  const isSendingChat = useRef(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileDataUrl, setFileDataUrl] = useState(null);

  const chatContainerRef = useRef(null);
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);

  // Scroll to bottom on updates (hanya scroll container chat untuk mencegah jank/layar melompat)
  useEffect(() => {
    if (isOpen && chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [memexChats, isOpen]);

  // Show attention dot if new chat messages arrive while closed
  useEffect(() => {
    if (!isOpen && memexChats.length > 0 && memexChats[memexChats.length - 1].role === 'assistant' && !showAttentionDot) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowAttentionDot(true);
    }
  }, [memexChats, isOpen, showAttentionDot]);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'id-ID';

      rec.onstart = () => {
        setIsRecording(true);
      };

      rec.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        if (transcript) {
          setChatInput(prev => (prev + ' ' + transcript).trim());
        }
      };

      rec.onerror = (e) => {
        console.error('Speech recognition error:', e.error);
        setIsRecording(false);
      };

      rec.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = rec;
    }
  }, []);

  const toggleVoiceInput = () => {
    if (!recognitionRef.current) {
      alert('Perekaman suara tidak didukung di browser ini. Harap gunakan Chrome atau browser modern.');
      return;
    }

    if (isRecording) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.start();
      } catch (err) {
        console.warn('Speech recognition start failed:', err);
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const MAX_SIZE_MB = 15;
      if (file.size > MAX_SIZE_MB * 1024 * 1024) {
        alert(`Berkas terlalu besar! Batas maksimal ukuran berkas adalah ${MAX_SIZE_MB}MB.`);
        return;
      }
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        setFileDataUrl(event.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendChat();
    }
  };

  const handleSendChat = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    // Guard: cegah double-send
    if (isSendingChat.current) return;
    isSendingChat.current = true;
    const userMsg = chatInput.trim();
    if ((!userMsg && !selectedFile) || loadingChat) {
      isSendingChat.current = false;
      return;
    }

    const apiKey = getApiKey();
    if (aiProvider !== 'qodirsai' && !apiKey) {
      alert('API Key belum diatur! Harap atur API Key di menu Pengaturan.');
      isSendingChat.current = false;
      return;
    }

    // Tampilkan pesan user ke chat history beserta lampiran
    const userDisplayMsg = userMsg 
      ? (selectedFile ? `${userMsg}\n\n📎 *[Berkas: ${selectedFile.name}]*` : userMsg)
      : `📎 *[Berkas: ${selectedFile.name}]*`;

    addMemexChat({ role: 'user', content: userDisplayMsg });
    setChatInput('');
    setLoadingChat(true);

    const currentFile = selectedFile;
    const currentDataUrl = fileDataUrl;

    // Reset state upload
    setSelectedFile(null);
    setFileDataUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';

    try {
      if (currentFile) {
        const fileExt = currentFile.name.split('.').pop().toLowerCase();
        const isTxt = ['txt', 'md', 'json'].includes(fileExt) || currentFile.type === 'text/plain' || currentFile.type === 'application/json';

        if (!isTxt && aiProvider !== 'gemini' && aiProvider !== 'qodirsai') {
          alert('Ekstraksi berkas gambar atau PDF saat ini hanya didukung untuk model Gemini atau Server Proxy. Silakan ubah provider Anda di halaman Pengaturan.');
          setLoadingChat(false);
          return;
        }

        let result;
        if (isTxt) {
          const fileTextContent = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (event) => resolve(event.target.result);
            reader.onerror = () => reject(new Error('Gagal membaca file teks.'));
            reader.readAsText(currentFile);
          });
          const combinedText = `Isi Dokumen (${currentFile.name}):\n${fileTextContent}\n\nCatatan Tambahan Pengguna:\n${userMsg}`;
          result = await extractMemexCard(apiKey, combinedText, aiProvider, aiModel);
        } else {
          result = await extractMemexCardWithMultimodal(apiKey, currentDataUrl, userMsg, aiProvider, aiModel);
        }

        const newCard = {
          id: Date.now().toString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          type: result.type || 'note',
          title: result.title || 'Catatan Chat',
          tags: result.tags || ['chat-upload'],
          data: result.data || { summary: userMsg || `Lampiran: ${currentFile.name}` },
          companionComment: result.companionComment || 'Tercatat!'
        };
        addMemexCard(newCard);

        addMemexChat({ 
          role: 'assistant', 
          content: `*[Mengomentari: ${result.title}]* ${result.companionComment || 'Udah gue catat ke jurnal lo ya!'}` 
        });
      } else {
        // Kirim SEMUA kartu sebagai konteks database Suki (bukan hanya beberapa terbaru)
        const allCards = [
          ...(memexCards || []),
          ...(financialEntries || []).map(entry => ({
            id: entry.id,
            createdAt: entry.createdAt,
            type: 'transaction',
            title: entry.description,
            data: {
              type: entry.type,
              category: entry.category,
              amount: entry.amount
            }
          }))
        ];
        const financialStatusContext = `
💰 DATA KEUANGAN TAMBAHAN:
• Dompet/Akun Kas:
  ${(wallets || []).map(w => `- [ID: ${w.id}] [${w.type.toUpperCase()}] ${w.name}: Rp ${w.balance.toLocaleString()}`).join('\n  ') || '- Belum ada dompet/akun.'}
• Anggaran Kategori:
  ${Object.entries(financialBudgets || {}).map(([cat, val]) => `- Kategori ${cat}: Target Rp ${val.toLocaleString()}`).join('\n  ') || '- Belum ada batas anggaran.'}
• Target Keuangan (Goals):
  ${(financialGoals || []).map(g => `- [ID: ${g.id}] ${g.name}: Terkumpul Rp ${g.current.toLocaleString()} / Target Rp ${g.target.toLocaleString()} (Progres: ${g.target > 0 ? Math.round((g.current / g.target) * 100) : 0}%)`).join('\n  ') || '- Belum ada target keuangan.'}
• Tagihan Rutin (Recurring Bills):
  ${(recurringBills || []).map(b => `- [ID: ${b.id}] [${b.isPaid ? 'LUNAS' : 'BELUM BAYAR'}] ${b.name}: Rp ${b.amount.toLocaleString()} (Jatuh Tempo: ${b.dueDate})`).join('\n  ') || '- Belum ada tagihan rutin.'}
• Catatan Utang & Piutang:
  ${(debts || []).map(d => `- [ID: ${d.id}] [${d.type === 'owe' ? 'UTANG' : 'PIUTANG'}] ${d.description}: Rp ${d.amount.toLocaleString()} (Jatuh Tempo: ${d.dueDate}, Status: ${d.isResolved ? 'Selesai' : 'Belum Selesai'})`).join('\n  ') || '- Belum ada catatan utang/piutang.'}
`;

        const combinedKnowledge = `${sukiKnowledge?.content || ''}\n\n${financialStatusContext}`;

        const reply = await generateCompanionChat(
          apiKey,
          memexCompanion,
          memexChats.concat({ role: 'user', content: userMsg }),
          allCards,
          userMsg,
          aiProvider,
          aiModel,
          combinedKnowledge,
          habits,
          activityLog
        );

        let cleanReply = reply.trim();

        // Helper untuk parse JSON dengan menghapus komentar secara aman
        const safeJsonParse = (str) => {
          try {
            const cleaned = str.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*")|(\/\/.*|\/\*[\s\S]*?\*\/)/g, (m, g) => g ? m : "");
            return JSON.parse(cleaned);
          } catch {
            return JSON.parse(str); // Fallback ke parse biasa
          }
        };

        // 1. Proses record_card (tambah kartu)
        const recordRegex = /<record_card>([\s\S]*?)<\/record_card>/g;
        let recordMatch;
        while ((recordMatch = recordRegex.exec(reply)) !== null) {
          try {
            const cardObj = safeJsonParse(recordMatch[1].trim());
            if (cardObj) {
              addMemexCard({
                type: cardObj.type || 'note',
                title: cardObj.title || 'Catatan Chat',
                tags: cardObj.tags || ['chat'],
                data: cardObj.data || { summary: userMsg },
                companionComment: reply.replace(/<record_card>[\s\S]*?<\/record_card>|<update_card>[\s\S]*?<\/update_card>|<delete_card>[\s\S]*?<\/delete_card>/g, '').trim(),
                ...(cardObj.createdAt ? { createdAt: cardObj.createdAt } : {})
              });
            }
          } catch (parseErr) {
            console.error("Gagal parse record_card dari chat Suki:", parseErr);
          }
        }

        // 2. Proses update_card (ubah kartu)
        const updateRegex = /<update_card>([\s\S]*?)<\/update_card>/g;
        let updateMatch;
        while ((updateMatch = updateRegex.exec(reply)) !== null) {
          try {
            const updateObj = safeJsonParse(updateMatch[1].trim());
            if (updateObj && updateObj.cardId) {
              updateMemexCard(updateObj.cardId, updateObj.updates);
            }
          } catch (updateErr) {
            console.error("Gagal parse update_card dari chat Suki:", updateErr);
          }
        }

        // 3. Proses delete_card (hapus kartu)
        const deleteRegex = /<delete_card>([\s\S]*?)<\/delete_card>/g;
        let deleteMatch;
        while ((deleteMatch = deleteRegex.exec(reply)) !== null) {
          try {
            const deleteObj = safeJsonParse(deleteMatch[1].trim());
            if (deleteObj && deleteObj.cardId) {
              deleteMemexCard(deleteObj.cardId);
            }
          } catch (deleteErr) {
            console.error("Gagal parse delete_card dari chat Suki:", deleteErr);
          }
        }

        // 4. Proses record_budget
        const budgetRegex = /<record_budget>([\s\S]*?)<\/record_budget>/g;
        let budgetMatch;
        while ((budgetMatch = budgetRegex.exec(reply)) !== null) {
          try {
            const budgetObj = safeJsonParse(budgetMatch[1].trim());
            if (budgetObj && budgetObj.category && budgetObj.amount !== undefined) {
              setFinancialBudgets({ ...financialBudgets, [budgetObj.category]: Number(budgetObj.amount) });
            }
          } catch (e) {
            console.error("Gagal parse record_budget:", e);
          }
        }

        // 5. Proses delete_budget
        const deleteBudgetRegex = /<delete_budget>([\s\S]*?)<\/delete_budget>/g;
        let deleteBudgetMatch;
        while ((deleteBudgetMatch = deleteBudgetRegex.exec(reply)) !== null) {
          try {
            const budgetObj = safeJsonParse(deleteBudgetMatch[1].trim());
            if (budgetObj && budgetObj.category) {
              const updatedBudgets = { ...financialBudgets };
              delete updatedBudgets[budgetObj.category];
              setFinancialBudgets(updatedBudgets);
            }
          } catch (e) {
            console.error("Gagal parse delete_budget:", e);
          }
        }

        // 6. Proses record_goal
        const goalRegex = /<record_goal>([\s\S]*?)<\/record_goal>/g;
        let goalMatch;
        while ((goalMatch = goalRegex.exec(reply)) !== null) {
          try {
            const goalObj = safeJsonParse(goalMatch[1].trim());
            if (goalObj) {
              addFinancialGoal({
                name: goalObj.name || 'Target Keuangan Baru',
                target: Number(goalObj.target || 0),
                current: Number(goalObj.current || 0),
                deadline: goalObj.deadline || new Date().toISOString().split('T')[0]
              });
            }
          } catch (e) {
            console.error("Gagal parse record_goal:", e);
          }
        }

        // 7. Proses update_goal
        const updateGoalRegex = /<update_goal>([\s\S]*?)<\/update_goal>/g;
        let updateGoalMatch;
        while ((updateGoalMatch = updateGoalRegex.exec(reply)) !== null) {
          try {
            const goalObj = safeJsonParse(updateGoalMatch[1].trim());
            if (goalObj && goalObj.goalId) {
              updateFinancialGoal(goalObj.goalId, goalObj.updates);
            }
          } catch (e) {
            console.error("Gagal parse update_goal:", e);
          }
        }

        // 8. Proses delete_goal
        const deleteGoalRegex = /<delete_goal>([\s\S]*?)<\/delete_goal>/g;
        let deleteGoalMatch;
        while ((deleteGoalMatch = deleteGoalRegex.exec(reply)) !== null) {
          try {
            const goalObj = safeJsonParse(deleteGoalMatch[1].trim());
            if (goalObj && goalObj.goalId) {
              deleteFinancialGoal(goalObj.goalId);
            }
          } catch (e) {
            console.error("Gagal parse delete_goal:", e);
          }
        }

        // 9. Proses record_bill
        const billRegex = /<record_bill>([\s\S]*?)<\/record_bill>/g;
        let billMatch;
        while ((billMatch = billRegex.exec(reply)) !== null) {
          try {
            const billObj = safeJsonParse(billMatch[1].trim());
            if (billObj) {
              addRecurringBill({
                name: billObj.name || 'Tagihan Baru',
                amount: Number(billObj.amount || 0),
                dueDate: billObj.dueDate || new Date().toISOString().split('T')[0]
              });
            }
          } catch (e) {
            console.error("Gagal parse record_bill:", e);
          }
        }

        // 10. Proses update_bill
        const updateBillRegex = /<update_bill>([\s\S]*?)<\/update_bill>/g;
        let updateBillMatch;
        while ((updateBillMatch = updateBillRegex.exec(reply)) !== null) {
          try {
            const billObj = safeJsonParse(updateBillMatch[1].trim());
            if (billObj && billObj.billId) {
              updateRecurringBill(billObj.billId, billObj.updates);
            }
          } catch (e) {
            console.error("Gagal parse update_bill:", e);
          }
        }

        // 11. Proses delete_bill
        const deleteBillRegex = /<delete_bill>([\s\S]*?)<\/delete_bill>/g;
        let deleteBillMatch;
        while ((deleteBillMatch = deleteBillRegex.exec(reply)) !== null) {
          try {
            const billObj = safeJsonParse(deleteBillMatch[1].trim());
            if (billObj && billObj.billId) {
              deleteRecurringBill(billObj.billId);
            }
          } catch (e) {
            console.error("Gagal parse delete_bill:", e);
          }
        }

        // 12. Proses record_debt
        const debtRegex = /<record_debt>([\s\S]*?)<\/record_debt>/g;
        let debtMatch;
        while ((debtMatch = debtRegex.exec(reply)) !== null) {
          try {
            const debtObj = safeJsonParse(debtMatch[1].trim());
            if (debtObj) {
              addDebt({
                description: debtObj.description || 'Catatan Utang/Piutang Baru',
                amount: Number(debtObj.amount || 0),
                type: debtObj.type || 'owe',
                dueDate: debtObj.dueDate || new Date().toISOString().split('T')[0]
              });
            }
          } catch (e) {
            console.error("Gagal parse record_debt:", e);
          }
        }

        // 13. Proses update_debt
        const updateDebtRegex = /<update_debt>([\s\S]*?)<\/update_debt>/g;
        let updateDebtMatch;
        while ((updateDebtMatch = updateDebtRegex.exec(reply)) !== null) {
          try {
            const debtObj = safeJsonParse(updateDebtMatch[1].trim());
            if (debtObj && debtObj.debtId) {
              updateDebt(debtObj.debtId, debtObj.updates);
            }
          } catch (e) {
            console.error("Gagal parse update_debt:", e);
          }
        }

        // 14. Proses delete_debt
        const deleteDebtRegex = /<delete_debt>([\s\S]*?)<\/delete_debt>/g;
        let deleteDebtMatch;
        while ((deleteDebtMatch = deleteDebtRegex.exec(reply)) !== null) {
          try {
            const debtObj = safeJsonParse(deleteDebtMatch[1].trim());
            if (debtObj && debtObj.debtId) {
              deleteDebt(debtObj.debtId);
            }
          } catch (e) {
            console.error("Gagal parse delete_debt:", e);
          }
        }

        // 15. Proses record_wallet
        const walletRegex = /<record_wallet>([\s\S]*?)<\/record_wallet>/g;
        let walletMatch;
        while ((walletMatch = walletRegex.exec(reply)) !== null) {
          try {
            const walletObj = safeJsonParse(walletMatch[1].trim());
            if (walletObj) {
              addWallet({
                name: walletObj.name || 'Dompet Baru',
                balance: Number(walletObj.balance || 0),
                type: walletObj.type || 'cash'
              });
            }
          } catch (e) {
            console.error("Gagal parse record_wallet:", e);
          }
        }

        // 16. Proses update_wallet
        const updateWalletRegex = /<update_wallet>([\s\S]*?)<\/update_wallet>/g;
        let updateWalletMatch;
        while ((updateWalletMatch = updateWalletRegex.exec(reply)) !== null) {
          try {
            const walletObj = safeJsonParse(updateWalletMatch[1].trim());
            if (walletObj && walletObj.walletId) {
              updateWallet(walletObj.walletId, walletObj.updates);
            }
          } catch (e) {
            console.error("Gagal parse update_wallet:", e);
          }
        }

        // 17. Proses delete_wallet
        const deleteWalletRegex = /<delete_wallet>([\s\S]*?)<\/delete_wallet>/g;
        let deleteWalletMatch;
        while ((deleteWalletMatch = deleteWalletRegex.exec(reply)) !== null) {
          try {
            const walletObj = safeJsonParse(deleteWalletMatch[1].trim());
            if (walletObj && walletObj.walletId) {
              deleteWallet(walletObj.walletId);
            }
          } catch (e) {
            console.error("Gagal parse delete_wallet:", e);
          }
        }

        // 18. Proses record_entry (direct transaction)
        const entryRegex = /<record_entry>([\s\S]*?)<\/record_entry>/g;
        let entryMatch;
        while ((entryMatch = entryRegex.exec(reply)) !== null) {
          try {
            const entryObj = safeJsonParse(entryMatch[1].trim());
            if (entryObj) {
              addFinancialEntry({
                type: entryObj.type || 'expense',
                category: entryObj.category || 'Lainnya',
                amount: Number(entryObj.amount || 0),
                date: entryObj.date || new Date().toISOString().split('T')[0],
                description: entryObj.description || 'Transaksi AI'
              });
            }
          } catch (e) {
            console.error("Gagal parse record_entry:", e);
          }
        }

        // 19. Proses delete_entry
        const deleteEntryRegex = /<delete_entry>([\s\S]*?)<\/delete_entry>/g;
        let deleteEntryMatch;
        while ((deleteEntryMatch = deleteEntryRegex.exec(reply)) !== null) {
          try {
            const entryObj = safeJsonParse(deleteEntryMatch[1].trim());
            if (entryObj && entryObj.entryId) {
              deleteFinancialEntry(entryObj.entryId);
            }
          } catch (e) {
            console.error("Gagal parse delete_entry:", e);
          }
        }

        // Bersihkan semua tag XML dari reply teks agar tidak muncul di chat bubble
        cleanReply = cleanReply
          .replace(/<record_card>[\s\S]*?<\/record_card>/g, '')
          .replace(/<update_card>[\s\S]*?<\/update_card>/g, '')
          .replace(/<delete_card>[\s\S]*?<\/delete_card>/g, '')
          .replace(/<record_budget>[\s\S]*?<\/record_budget>/g, '')
          .replace(/<delete_budget>[\s\S]*?<\/delete_budget>/g, '')
          .replace(/<record_goal>[\s\S]*?<\/record_goal>/g, '')
          .replace(/<update_goal>[\s\S]*?<\/update_goal>/g, '')
          .replace(/<delete_goal>[\s\S]*?<\/delete_goal>/g, '')
          .replace(/<record_bill>[\s\S]*?<\/record_bill>/g, '')
          .replace(/<update_bill>[\s\S]*?<\/update_bill>/g, '')
          .replace(/<delete_bill>[\s\S]*?<\/delete_bill>/g, '')
          .replace(/<record_debt>[\s\S]*?<\/record_debt>/g, '')
          .replace(/<update_debt>[\s\S]*?<\/update_debt>/g, '')
          .replace(/<delete_debt>[\s\S]*?<\/delete_debt>/g, '')
          .replace(/<record_wallet>[\s\S]*?<\/record_wallet>/g, '')
          .replace(/<update_wallet>[\s\S]*?<\/update_wallet>/g, '')
          .replace(/<delete_wallet>[\s\S]*?<\/delete_wallet>/g, '')
          .replace(/<record_entry>[\s\S]*?<\/record_entry>/g, '')
          .replace(/<delete_entry>[\s\S]*?<\/delete_entry>/g, '')
          .trim();

        addMemexChat({ role: 'assistant', content: cleanReply });
      }
    } catch (err) {
      console.error(err);
      addMemexChat({ 
        role: 'assistant', 
        content: 'Duh sorry, otak AI gue lagi ngambek nih. Coba tanya lagi ya!' 
      });
    } finally {
      setLoadingChat(false);
      isSendingChat.current = false;
    }
  };

  const handleClearChat = () => {
    if (window.confirm('Hapus riwayat obrolan dengan Suki?')) {
      clearMemexChats();
    }
  };

  const handleOpenWidget = () => {
    setIsOpen(true);
    setShowAttentionDot(false);
  };

  if (location.pathname === '/memex') {
    return null;
  }

  return (
    <>
      {/* Floating Chat Bubble Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={handleOpenWidget}
          className={`suki-fab ${showAttentionDot ? 'suki-fab-pulse' : ''}`}
          aria-label={`Buka obrolan dengan ${memexCompanion.name}`}
          title={`Mengobrol dengan ${memexCompanion.name}`}
        >
          <span aria-hidden="true">{memexCompanion.avatar || '🐱'}</span>
          {showAttentionDot && <span className="suki-attention-dot" aria-hidden="true" />}
        </button>
      )}

      {/* Pop-up Chat Window (Bottom Sheet / Fullscreen on Mobile, Floating Panel on Desktop) */}
      {isOpen && (
        <div
          className="suki-chat-panel"
          role="dialog"
          aria-label={`Obrolan dengan ${memexCompanion.name}`}
        >
          {/* Chat Header */}
          <div className="suki-chat-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '1.65rem' }} aria-hidden="true">{memexCompanion.avatar || '🐱'}</span>
              <div>
                <h4 style={{ margin: 0, color: 'white', fontWeight: 600, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  {memexCompanion.name}
                  {sukiKnowledge?.content && <Sparkles size={13} color="#c084fc" aria-hidden="true" />}
                </h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} aria-hidden="true" />
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Co-Thinker Online</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              {memexChats.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="suki-icon-btn"
                  aria-label="Hapus riwayat obrolan"
                  title="Hapus riwayat obrolan"
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="suki-icon-btn"
                aria-label="Tutup obrolan"
                title="Tutup Obrolan"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Chat Messages Area */}
          <div ref={chatContainerRef} className="suki-chat-messages">
            {memexChats.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '3rem 1rem', fontSize: '0.88rem' }}>
                <MessageCircle size={36} color="var(--primary)" style={{ opacity: 0.45, marginBottom: '0.75rem', display: 'block', marginLeft: 'auto', marginRight: 'auto' }} aria-hidden="true" />
                <span>Hai! Gue {memexCompanion.name}.{sukiKnowledge?.content ? ' Katalog toko lo udah gue inget nih!' : ' Ada yang mau diobrolin?'}</span>
              </div>
            ) : (
              memexChats.map(chat => (
                <div
                  key={chat.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: chat.role === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '86%',
                    alignSelf: chat.role === 'user' ? 'flex-end' : 'flex-start',
                  }}
                >
                  <div
                    style={{
                      padding: '0.7rem 0.9rem',
                      borderRadius: chat.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      background: chat.role === 'user'
                        ? 'linear-gradient(135deg, var(--primary), var(--accent))'
                        : 'rgba(255, 255, 255, 0.06)',
                      color: 'white',
                      fontSize: '0.88rem',
                      lineHeight: 1.5,
                      wordBreak: 'break-word',
                      border: chat.role === 'user' ? 'none' : '1px solid rgba(255, 255, 255, 0.06)',
                    }}
                  >
                    <MarkdownRenderer text={chat.content} />
                  </div>
                  <span style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '3px', alignSelf: chat.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    {formatChatTime(chat.timestamp)}
                  </span>
                </div>
              ))
            )}

            {loadingChat && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', alignSelf: 'flex-start' }}>
                <div style={{ padding: '0.65rem 0.85rem', borderRadius: '16px 16px 16px 4px', background: 'rgba(255, 255, 255, 0.06)', display: 'flex', gap: '4px', alignItems: 'center' }}>
                  <span className="pulsing-dot" />
                  <span className="pulsing-dot" />
                  <span className="pulsing-dot" />
                </div>
              </div>
            )}
          </div>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            style={{ display: 'none' }}
            accept=".txt,.md,.json,.pdf,image/*"
          />

          {selectedFile && (
            <div className="suki-file-preview">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '240px' }}>
                  {selectedFile.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setFileDataUrl(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="suki-icon-btn"
                style={{ color: 'var(--danger)' }}
                aria-label="Hapus lampiran"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Chat Input Bar */}
          <form onSubmit={handleSendChat} className="suki-chat-input-bar">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`suki-circle-btn ${selectedFile ? 'active-accent' : ''}`}
              aria-label="Lampirkan dokumen atau foto"
              title="Lampirkan Dokumen/Foto"
            >
              <Plus size={18} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`suki-circle-btn ${isRecording ? 'active-danger' : ''}`}
              aria-label={isRecording ? 'Berhenti merekam' : 'Tulis dengan suara'}
              title={isRecording ? 'Berhenti Merekam' : 'Tulis dengan Suara'}
            >
              {isRecording ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
            </button>

            <textarea
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isRecording ? 'Mendengarkan...' : `Ketik pesan ke ${memexCompanion.name}...`}
              aria-label={`Ketik pesan ke ${memexCompanion.name}`}
              disabled={loadingChat}
              rows={1}
              className="suki-textarea"
            />

            <button
              type="submit"
              disabled={(!chatInput.trim() && !selectedFile) || loadingChat}
              className={`suki-circle-btn ${(chatInput.trim() || selectedFile) && !loadingChat ? 'active-primary' : ''}`}
              aria-label="Kirim pesan"
            >
              <Send size={17} aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
