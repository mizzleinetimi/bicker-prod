import { useEffect, useState } from "react";
import { canCreateAnonymousBick, getAnonymousBickCount, getCurrentUser, onAuthStateChange, signOut } from "@/lib/auth";
import type { User as SupabaseUser } from '@supabase/supabase-js';
import Link from "next/link";
import Logo from "./Logo";
import { Bookmark, LogOut, TrendingUp, Upload, User } from "lucide-react";
import AuthModal from "@/features/auth/components/AuthModal";
import { useRouter } from "next/navigation";

interface HeaderProps {
  showAuthPrompt?: boolean;
  onAuthSuccess?: () => void;
}

const Header: React.FC<HeaderProps> = ({ showAuthPrompt = false, onAuthSuccess }) => {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [anonymousBickCount, setAnonymousBickCount] = useState(0);
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  
  const router = useRouter();

  useEffect(() => {
    // Get initial user
    const initializeAuth = async () => {
      try {
        const currentUser = await getCurrentUser();
        setUser(currentUser);
      } catch (error) {
        console.error('Error getting current user:', error);
        setUser(null);
      } finally {
        setIsLoadingUser(false);
      }
    };

    initializeAuth();

    // Listen for auth changes
    const { data: { subscription } } = onAuthStateChange((user) => {
      setUser(user);
      setShowUserMenu(false);
      setIsLoadingUser(false);
      
      // Update anonymous bick count when user changes
      if (!user) {
        setAnonymousBickCount(getAnonymousBickCount());
      } else {
        setAnonymousBickCount(0); // Reset for authenticated users
      }
    });

    // Update anonymous bick count
    setAnonymousBickCount(getAnonymousBickCount());

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Show auth prompt when requested
  useEffect(() => {
    if (showAuthPrompt && !user && !isLoadingUser) {
      setAuthMode('signup');
      setIsAuthModalOpen(true);
    }
  }, [showAuthPrompt, user, isLoadingUser]);

  const handleSignOut = async () => {
    try {
      await signOut();
      setShowUserMenu(false);
      // Update anonymous bick count after sign out
      setAnonymousBickCount(getAnonymousBickCount());
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const handleAuthSuccess = () => {
    setIsAuthModalOpen(false);
    setAnonymousBickCount(0); // Reset for authenticated users
    onAuthSuccess?.();
  };

  const openAuthModal = (mode: 'signin' | 'signup') => {
    setAuthMode(mode);
    setIsAuthModalOpen(true);
  };

  const handleUploadClick = (e: React.MouseEvent) => {
    // Check if user is not authenticated and has exhausted free bicks
    if (!user && !canCreateAnonymousBick()) {
      e.preventDefault();
      setAuthMode('signup');
      setIsAuthModalOpen(true);
      return;
    }
    
    // Otherwise, navigate normally
    router.push('/upload');
  };

  const getUserDisplayName = () => {
    if (!user) return '';
    return user.user_metadata?.username || user.email?.split('@')[0] || 'User';
  };

  return (
    <>
      <header className="bg-gray-900/80 backdrop-blur-sm border-b border-gray-800 sticky top-0 z-40">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="group">
              <div className="transition-transform duration-200 group-hover:scale-105">
                <Logo size="md" />
              </div>
            </Link>

            {/* Navigation */}
            <nav className="hidden md:flex items-center gap-6">
              <button
                onClick={handleUploadClick}
                className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Upload
              </button>
              <Link 
                href="/explore" 
                className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors"
              >
                <TrendingUp className="w-4 h-4" />
                Explore
              </Link>
              {user && (
                <Link 
                  href="/saved" 
                  className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors"
                >
                  <Bookmark className="w-4 h-4" />
                  Saved
                </Link>
              )}
            </nav>

            {/* Auth Section */}
            <div className="flex items-center gap-4">
              {/* Anonymous User Info */}
              {!user && !isLoadingUser && (
                <div className="hidden sm:flex items-center gap-3">
                  <div className="text-xs text-gray-400">
                    <span className="text-bickqr-yellow font-medium">{3 - anonymousBickCount}</span> free bicks left
                  </div>
                  {anonymousBickCount >= 2 && (
                    <button
                      onClick={() => openAuthModal('signup')}
                      className="text-xs bg-bickqr-yellow text-black px-3 py-1 rounded-full font-medium hover:bg-yellow-500 transition-colors"
                    >
                      Sign up for unlimited
                    </button>
                  )}
                </div>
              )}

              {user ? (
                /* Authenticated User Menu */
                <div className="relative">
                  <button
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 px-3 py-2 rounded-xl transition-colors"
                  >
                    <div className="w-6 h-6 bg-gradient-to-br from-bickqr-red to-bickqr-yellow rounded-full flex items-center justify-center">
                      <User className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-white text-sm font-medium hidden sm:block">
                      {getUserDisplayName()}
                    </span>
                  </button>

                  {showUserMenu && (
                    <div className="absolute right-0 top-full mt-2 w-48 bg-gray-800 border border-gray-700 rounded-xl shadow-lg py-2 z-50">
                      <div className="px-4 py-2 border-b border-gray-700">
                        <p className="text-white text-sm font-medium">{getUserDisplayName()}</p>
                        <p className="text-gray-400 text-xs">{user.email}</p>
                      </div>
                      
                      <button
                        onClick={handleUploadClick}
                        className="w-full flex items-center gap-2 px-4 py-2 text-gray-300 hover:text-white hover:bg-gray-700 transition-colors text-left"
                      >
                        <Upload className="w-4 h-4" />
                        Upload Bick
                      </button>
                      
                      <Link
                        href="/saved"
                        className="flex items-center gap-2 px-4 py-2 text-gray-300 hover:text-white hover:bg-gray-700 transition-colors"
                        onClick={() => setShowUserMenu(false)}
                      >
                        <Bookmark className="w-4 h-4" />
                        Saved Bicks
                      </Link>
                      
                      <button
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-2 px-4 py-2 text-gray-300 hover:text-white hover:bg-gray-700 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : !isLoadingUser ? (
                /* Unauthenticated User Buttons */
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openAuthModal('signin')}
                    className="text-gray-300 hover:text-white transition-colors text-sm font-medium"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => openAuthModal('signup')}
                    className="bg-bickqr-red hover:bg-bickqr-red-hover text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm"
                  >
                    Sign Up
                  </button>
                </div>
              ) : (
                /* Loading State */
                <div className="w-8 h-8 border-2 border-gray-600 border-t-bickqr-yellow rounded-full animate-spin"></div>
              )}
            </div>
          </div>

          {/* Mobile Navigation */}
          <nav className="md:hidden flex items-center justify-center gap-6 mt-4 pt-4 border-t border-gray-800">
            <button
              onClick={handleUploadClick}
              className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors text-sm cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload
            </button>
            <Link 
              href="/explore" 
              className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors text-sm"
            >
              <TrendingUp className="w-4 h-4" />
              Explore
            </Link>
            {user && (
              <Link 
                href="/saved" 
                className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors text-sm"
              >
                <Bookmark className="w-4 h-4" />
                Saved
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        mode={authMode}
        onSuccess={handleAuthSuccess}
      />

      {/* Click outside to close user menu */}
      {showUserMenu && (
        <div 
          className="fixed inset-0 z-30" 
          onClick={() => setShowUserMenu(false)}
        />
      )}
    </>
  );
};

export default Header;