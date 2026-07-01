import React, { useState, FormEvent, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { playClick } from '../lib/audio';
import { Brain, Sparkles, LogIn, ArrowRight, UserPlus, Mail, Lock, User, AtSign, School, GraduationCap } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { signInWithPopup } from 'firebase/auth';

interface LoginScreenProps {
  onLogin: (username: string, role: 'user' | 'admin') => void;
}

export default function LoginScreen({ onLogin }: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  
  // Login States
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  
  // Register States
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regKelas, setRegKelas] = useState('');
  const [regSekolah, setRegSekolah] = useState('');
  
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    playClick();
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      
      const email = user.email || '';
      const name = user.displayName || 'User Google';
      
      let role: 'user' | 'admin' = 'user';
      if (email.toLowerCase() === 'mrx01011@gmail.com' || name.toLowerCase() === 'mrx01011@gmail.com') {
        role = 'admin';
      }

      onLogin(email || name, role);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Terjadi kesalahan saat masuk dengan Google.');
    }
  };

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    playClick();
    const trimmed = loginIdentifier.trim();
    if (!trimmed || !loginPassword) {
      setError('Harap isi semua field!');
      return;
    }
    
    // Check if it's admin login (for demo purposes)
    let role: 'user' | 'admin' = 'user';
    if (loginPassword === 'admin' && trimmed.toLowerCase() === 'mrx01011@gmail.com') {
      role = 'admin';
    }

    setError(null);
    onLogin(trimmed, role);
  };

  const handleRegisterSubmit = (e: FormEvent) => {
    e.preventDefault();
    playClick();
    if (!regName || !regUsername || !regEmail || !regPassword || !regConfirmPassword || !regKelas || !regSekolah) {
      setError('Harap isi semua field!');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Konfirmasi password tidak cocok!');
      return;
    }
    
    setError(null);
    
    // Save to the database
    fetch('/api/students/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nickname: regUsername.trim(),
        fullname: regName.trim(),
        email: regEmail.trim(),
        kelas: regKelas.trim(),
        sekolah: regSekolah.trim()
      })
    })
    .then(res => {
      if (!res.ok) throw new Error("Gagal menyimpan data pendaftaran.");
      return res.json();
    })
    .then(() => {
      // Store locally
      localStorage.setItem(`student_fullname_${regUsername.trim()}`, regName.trim());
      localStorage.setItem(`student_kelas_${regUsername.trim()}`, regKelas.trim());
      localStorage.setItem(`student_sekolah_${regUsername.trim()}`, regSekolah.trim());
      
      onLogin(regUsername.trim(), 'user');
    })
    .catch(err => {
      console.error(err);
      // Fallback to local login even if backend fails
      localStorage.setItem(`student_fullname_${regUsername.trim()}`, regName.trim());
      localStorage.setItem(`student_kelas_${regUsername.trim()}`, regKelas.trim());
      localStorage.setItem(`student_sekolah_${regUsername.trim()}`, regSekolah.trim());
      onLogin(regUsername.trim(), 'user');
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4 transition-colors duration-300">
      {/* Background ambient glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] sm:w-[500px] h-[350px] sm:h-[500px] rounded-full bg-blue-500/10 dark:bg-blue-500/5 blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/4 w-[300px] h-[300px] rounded-full bg-indigo-500/10 dark:bg-indigo-500/5 blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-md relative z-10"
      >
        {/* Brand Header / Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-xl shadow-blue-500/20 mb-4 animate-pulse">
            <Brain className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight flex items-center justify-center gap-2 font-display">
            ScoreUp
            <span className="text-xs font-extrabold uppercase bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 py-1 px-2.5 rounded-full flex items-center gap-1 border border-blue-200 dark:border-blue-800/50">
              <Sparkles className="w-3 h-3" />
              AI
            </span>
          </h1>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-2">
            AI-powered Study Quiz Builder
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/50 dark:shadow-none transition-colors duration-300 overflow-hidden">
          
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-2"
            >
              ⚠️ {error}
            </motion.div>
          )}

          {mode === 'login' ? (
            <motion.form
              key="login"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              onSubmit={handleLoginSubmit}
              className="space-y-4"
            >
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-6">Masuk / Login 🚀</h2>
              
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Email / Username</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <User className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="Masukkan Email atau Username"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-semibold text-sm transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Lock className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan Password"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-semibold text-sm transition-all"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between mt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 focus:ring-2 accent-blue-600 cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Remember Me</span>
                </label>
                <button type="button" className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                  Forgot Password?
                </button>
              </div>

              <button
                type="submit"
                className="w-full mt-6 flex items-center justify-center gap-2 font-bold py-3.5 px-5 rounded-xl text-sm transition-all shadow-md cursor-pointer active:scale-98 text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/15"
              >
                <LogIn className="w-4 h-4" />
                Masuk
              </button>

              <div className="relative flex items-center py-4">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
                <span className="shrink-0 px-4 text-xs font-bold text-slate-400 uppercase tracking-wider">ATAU</span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-3 font-bold py-3.5 px-5 rounded-xl text-sm transition-all shadow-sm cursor-pointer border border-slate-200 dark:border-slate-700/50 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                <span>Masuk dengan Google</span>
              </button>

              <p className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400 pt-2">
                Belum punya akun?{' '}
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setError(null);
                    setMode('register');
                  }}
                  className="text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer"
                >
                  Daftar di sini
                </button>
              </p>
            </motion.form>
          ) : (
            <motion.form
              key="register"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onSubmit={handleRegisterSubmit}
              className="space-y-3"
            >
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-4">Daftar Akun 🌟</h2>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Nama Lengkap</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <User className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Nama Lengkap Anda"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-semibold text-sm transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Username</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <AtSign className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="Username"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-semibold text-sm transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Email</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Mail className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="alamat@email.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-semibold text-sm transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Kelas</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <GraduationCap className="w-4 h-4 text-slate-400" />
                    </div>
                    <input
                      type="text"
                      value={regKelas}
                      onChange={(e) => setRegKelas(e.target.value)}
                      placeholder="Contoh: XII IPA 1"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-semibold text-sm transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Sekolah</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <School className="w-4 h-4 text-slate-400" />
                    </div>
                    <input
                      type="text"
                      value={regSekolah}
                      onChange={(e) => setRegSekolah(e.target.value)}
                      placeholder="Contoh: SMA N 1"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-semibold text-sm transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Password</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <input
                      type="password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-semibold text-sm transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Konfirmasi</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <input
                      type="password"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Ulangi"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-semibold text-sm transition-all"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full mt-6 flex items-center justify-center gap-2 font-bold py-3.5 px-5 rounded-xl text-sm transition-all shadow-md cursor-pointer active:scale-98 text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/15"
              >
                <UserPlus className="w-4 h-4" />
                Daftar Sekarang
              </button>

              <p className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400 pt-3">
                Sudah punya akun?{' '}
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setError(null);
                    setMode('login');
                  }}
                  className="text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer"
                >
                  Masuk di sini
                </button>
              </p>
            </motion.form>
          )}

        </div>
      </motion.div>
    </div>
  );
}

