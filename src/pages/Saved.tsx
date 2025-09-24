import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Trash2, AlertCircle, ArrowLeft } from 'lucide-react';
import Header from '../components/Header';
import ClipCard from '../components/ClipCard';
import { getUserBookmarks, removeBookmark, getUserBookmarkCount } from '../lib/bookmarkService';
import { getCurrentUser } from '../lib/auth';
import type { Bookmark as BookmarkType } from '../lib/bookmarkService';
import type { User } from '@supabase/supabase-js';

const Saved: React.FC = () => {
  const [bookmarks, setBookmarks] = useState<BookmarkType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [bookmarkCount, setBookmarkCount] = useState(0);
  const [removingBookmark, setRemovingBookmark] = useState<string | null>(null);

  useEffect(() => {
    const initializePage = async () => {
      try {
        setLoading(true);
        setError(null);

        // Check authentication
        const currentUser = await getCurrentUser();
        if (!currentUser) {
          setError('Please sign in to view your saved bicks');
          return;
        }

        setUser(currentUser);

        // Fetch bookmarks and count
        const [bookmarksData, count] = await Promise.all([
          getUserBookmarks(50, 0), // Get first 50 bookmarks
          getUserBookmarkCount()
        ]);

        setBookmarks(bookmarksData);
        setBookmarkCount(count);

      } catch (err) {
        console.error('Error loading saved bicks:', err);
        setError('Failed to load saved bicks');
      } finally {
        setLoading(false);
      }
    };

    initializePage();
  }, []);

  const handleRemoveBookmark = async (bookmarkId: string, clipTitle: string) => {
    if (!confirm(`Remove "${clipTitle}" from your saved bicks?`)) {
      return;
    }

    setRemovingBookmark(bookmarkId);
    try {
      await removeBookmark(bookmarkId);
      
      // Update local state
      setBookmarks(prev => prev.filter(b => b.id !== bookmarkId));
      setBookmarkCount(prev => prev - 1);
      
    } catch (error) {
      console.error('Error removing bookmark:', error);
      alert('Failed to remove bookmark. Please try again.');
    } finally {
      setRemovingBookmark(null);
    }
  };

  const handleBookmarkChange = (clipId: string, isBookmarked: boolean) => {
    if (!isBookmarked) {
      // Remove from local state when unbookmarked
      setBookmarks(prev => prev.filter(b => b.clip_id !== clipId));
      setBookmarkCount(prev => prev - 1);
    }
  };

  if (loading) {
    return (
      <>
        <Header />
        <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white flex items-center justify-center">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-bickqr-yellow border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-white/70">Loading your saved bicks...</p>
          </div>
        </div>
      </>
    );
  }

  if (error || !user) {
    return (
      <>
        <Header />
        <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white">
          <div className="container mx-auto px-6 py-8">
            <div className="max-w-md mx-auto text-center">
              <div className="bg-gray-900/80 backdrop-blur-sm rounded-2xl p-6 border border-gray-800">
                <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
                <h1 className="text-lg font-bold mb-2 text-red-400">Access Required</h1>
                <p className="text-gray-400 text-sm mb-4">{error || 'Please sign in to view saved bicks'}</p>
                <Link to="/explore" className="btn-primary text-sm">
                  Browse Bicks
                </Link>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Header />
      
      <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white">
        {/* Animated background elements */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 left-10 w-2 h-2 bg-bickqr-yellow/20 rounded-full animate-pulse"></div>
          <div className="absolute top-40 right-20 w-1 h-1 bg-bickqr-red/30 rounded-full animate-pulse delay-1000"></div>
          <div className="absolute bottom-32 left-1/4 w-1.5 h-1.5 bg-bickqr-yellow/15 rounded-full animate-pulse delay-500"></div>
        </div>

        <div className="relative z-10 container mx-auto px-6 py-8">
          <div className="max-w-5xl mx-auto">
            {/* Header */}
            <div className="mb-12">
              <Link 
                to="/explore" 
                className="inline-flex items-center gap-2 text-gray-400 hover:text-white transition-colors duration-200 mb-6 group"
              >
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform duration-200" />
                Back to Explore
              </Link>
              
              <div className="flex items-center gap-4 mb-4">
                <div className="flex items-center gap-3 px-6 py-3 bg-gradient-to-r from-bickqr-yellow/20 to-bickqr-red/20 backdrop-blur-sm rounded-2xl border border-bickqr-yellow/30">
                  <Bookmark className="w-6 h-6 text-bickqr-yellow" />
                  <h1 className="text-3xl md:text-4xl font-bold text-white">
                    Saved Bicks
                  </h1>
                </div>
              </div>
              
              <div className="flex items-center gap-4">
                <div className="px-4 py-2 bg-gray-900/50 backdrop-blur-sm rounded-xl border border-gray-700/30">
                  <span className="text-gray-300">
                    <span className="font-semibold text-white">{bookmarkCount}</span> saved bick{bookmarkCount !== 1 ? 's' : ''}
                  </span>
                </div>
                
                {bookmarkCount > 0 && (
                  <div className="px-4 py-2 bg-gradient-to-r from-bickqr-red/10 to-bickqr-yellow/10 backdrop-blur-sm rounded-xl border border-bickqr-yellow/20">
                    <span className="text-bickqr-yellow font-medium">Your collection</span>
                  </div>
                )}
              </div>
            </div>

            {/* Bookmarks Grid */}
            {bookmarks.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-6xl mx-auto">
                {bookmarks.map((bookmark, index) => {
                  if (!bookmark.clip) return null;
                  
                  return (
                    <div
                      key={bookmark.id}
                      className="relative animate-fade-in w-full group"
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      {/* Remove bookmark button */}
                      <button
                        onClick={() => handleRemoveBookmark(bookmark.id, bookmark.clip!.title)}
                        disabled={removingBookmark === bookmark.id}
                        className="absolute top-2 right-2 z-20 p-2 bg-red-600/80 hover:bg-red-600 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Remove from saved"
                      >
                        {removingBookmark === bookmark.id ? (
                          <div className="w-4 h-4 border border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>

                      <ClipCard 
                        clip={bookmark.clip}
                        variant={index === 0 ? 'featured' : 'default'}
                        onBookmarkChange={(isBookmarked) => handleBookmarkChange(bookmark.clip_id, isBookmarked)}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Empty State */
              <div className="text-center py-16">
                <div className="max-w-md mx-auto">
                  <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-gray-800 to-gray-900 rounded-full flex items-center justify-center">
                    <Bookmark className="w-12 h-12 text-gray-600" />
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-4">
                    No saved bicks yet
                  </h3>
                  <p className="text-gray-400 mb-6">
                    Start saving your favorite bicks to build your personal collection!
                  </p>
                  <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <Link 
                      to="/explore" 
                      className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-bickqr-red to-bickqr-yellow text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-200"
                    >
                      Discover Bicks
                    </Link>
                    <Link 
                      to="/upload" 
                      className="inline-flex items-center gap-2 px-6 py-3 bg-gray-800 hover:bg-gray-700 text-white font-semibold rounded-xl transition-all duration-200"
                    >
                      Create Your Own
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Custom animations */}
      <style jsx>{`
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        .animate-fade-in {
          animation: fade-in 0.6s ease-out forwards;
        }
      `}</style>
    </>
  );
};

export default Saved;