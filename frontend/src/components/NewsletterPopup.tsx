import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Mail, Bell, ArrowRight, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { Button } from './ui/Button';
import { cn } from '../lib/utils';
import { useTranslation } from 'react-i18next';
import api from '../services/api';

export const NewsletterPopup = () => {
    const { t } = useTranslation();
    const [isVisible, setIsVisible] = useState(false);
    const [email, setEmail] = useState('');
    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
    const [message, setMessage] = useState('');
    const [selectedInterests, setSelectedInterests] = useState<string[]>([]);

    const sectors = [
        { id: 'finance', label: 'Finance' },
        { id: 'governance', label: 'Gouv.' },
        { id: 'tech', label: 'Tech' },
        { id: 'energy', label: 'Énergie' },
        { id: 'leadership', label: 'Leaders.' }
    ];

    useEffect(() => {
        const hasSubscribed = localStorage.getItem('newsletter_modal_v2_subscribed');

        if (!hasSubscribed) {
            const timer = setTimeout(() => {
                setIsVisible(true);
            }, 1000);
            return () => clearTimeout(timer);
        }
    }, []);

    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') handleDismiss();
        };
        if (isVisible) {
            document.body.style.overflow = 'hidden';
            window.addEventListener('keydown', handleEsc);
        }
        return () => {
            document.body.style.overflow = '';
            window.removeEventListener('keydown', handleEsc);
        };
    }, [isVisible]);

    const handleDismiss = () => {
        setIsVisible(false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;

        setStatus('loading');
        try {
            await api.post('/newsletter/subscribe', {
                email,
                interests: selectedInterests
            });
            setStatus('success');
            setMessage(t('home.newsletter.success', 'Merci ! Vous êtes maintenant inscrit à notre newsletter.'));
            localStorage.setItem('newsletter_modal_v2_subscribed', 'true');
            setTimeout(() => setIsVisible(false), 3000);
        } catch (error) {
            setStatus('error');
            setMessage(t('home.newsletter.error', 'Une erreur est survenue. Veuillez réessayer.'));
        }
    };

    const toggleInterest = (id: string) => {
        setSelectedInterests(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    return (
        <AnimatePresence>
            {isVisible && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="fixed inset-0 z-[200] flex items-center justify-center p-4"
                    onClick={handleDismiss}
                >
                    {/* Backdrop */}
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 30, delay: 0.1 }}
                        className="relative w-full max-w-md overflow-hidden rounded-3xl shadow-[0_40px_100px_-20px_rgba(0,0,0,0.5)]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Top decorative gradient band */}
                        <div className="h-1.5 bg-gradient-to-r from-brand-primary via-brand-accent to-brand-primary" />

                        <div className="bg-brand-secondary p-8 sm:p-10 relative overflow-hidden">
                            {/* Background decorations */}
                            <div className="absolute top-0 right-0 w-40 h-40 bg-brand-primary/8 blur-3xl -mr-20 -mt-20" />
                            <div className="absolute bottom-0 left-0 w-32 h-32 bg-brand-accent/10 blur-3xl -ml-16 -mb-16" />

                            {/* Close button */}
                            <button
                                onClick={handleDismiss}
                                className="absolute top-4 right-4 p-2 text-white/30 hover:text-white hover:bg-white/10 rounded-full transition-all"
                                aria-label="Close"
                            >
                                <X className="w-5 h-5" />
                            </button>

                            <div className="relative">
                                {/* Icon + badge */}
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="w-12 h-12 bg-brand-primary rounded-2xl flex items-center justify-center border border-white/10 shadow-lg shadow-brand-primary/20">
                                        <Bell className="text-white w-5 h-5 animate-bounce" />
                                    </div>
                                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/8 border border-white/10">
                                        <Sparkles className="w-3 h-3 text-brand-accent" />
                                        <span className="text-[9px] font-black uppercase tracking-[0.3em] text-white/70">
                                            {t('home.newsletter.badge', 'Restons Connectés')}
                                        </span>
                                    </div>
                                </div>

                                <h3 className="text-3xl font-serif italic font-bold text-white mb-4 tracking-tight">
                                    {t('home.newsletter.title', "Stay Informed")}
                                </h3>
                                <p className="text-white/80 text-sm leading-relaxed mb-10 font-medium">
                                    {t('home.newsletter.desc', "Strategic analyses, audit reports and pan-African trends, delivered exclusively each month.")}
                                </p>

                                {status === 'success' ? (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="flex flex-col items-center py-8 text-center"
                                    >
                                        <CheckCircle2 className="w-14 h-14 text-brand-primary mb-6" />
                                        <p className="text-brand-primary font-bold text-sm uppercase tracking-widest leading-relaxed">
                                            {message}
                                        </p>
                                    </motion.div>
                                ) : (
                                    <form onSubmit={handleSubmit} className="space-y-5">
                                        <div className="relative group">
                                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-brand-primary transition-colors" />
                                            <input
                                                type="email"
                                                placeholder={t('home.newsletter.placeholder', 'Your email address')}
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                required
                                                className="w-full bg-white/10 border border-white/20 rounded-xl pl-12 pr-4 py-4 text-white text-sm outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary transition-all font-medium placeholder:text-white/50"
                                            />
                                        </div>

                                        <div className="space-y-3">
                                            <p className="text-[10px] font-black text-white/60 uppercase tracking-widest ml-1">SECTEURS D'INTÉRÊT :</p>
                                            <div className="flex flex-wrap gap-2">
                                                {sectors.map((s) => (
                                                    <button
                                                        key={s.id}
                                                        type="button"
                                                        onClick={() => toggleInterest(s.id)}
                                                        className={cn(
                                                            "px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all border",
                                                            selectedInterests.includes(s.id)
                                                                ? "bg-brand-primary text-white border-brand-primary shadow-lg shadow-brand-primary/20"
                                                                : "bg-white/10 text-white/70 border-white/20 hover:border-brand-primary/40"
                                                        )}
                                                    >
                                                        {s.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <Button
                                            type="submit"
                                            disabled={status === 'loading'}
                                            className="w-full h-14 bg-brand-primary hover:bg-white hover:text-brand-secondary transition-all font-bold text-[10px] uppercase tracking-[0.2em] flex items-center justify-center gap-3 group border-none rounded-xl shadow-lg shadow-brand-primary/20"
                                        >
                                            {status === 'loading' ? (
                                                <Loader2 className="w-5 h-5 animate-spin" />
                                            ) : (
                                                <>
                                                    {t('home.newsletter.subscribe', "S'abonner maintenant")}
                                                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                                                </>
                                            )}
                                        </Button>

                                        {status === 'error' && (
                                            <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest text-center">
                                                {message}
                                            </p>
                                        )}
                                    </form>
                                )}

                                <p className="mt-8 text-[10px] text-white/40 text-center font-bold uppercase tracking-[0.3em]">
                                    🔒 ZERO SPAM. JUST EXCELLENCE.
                                </p>
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};
