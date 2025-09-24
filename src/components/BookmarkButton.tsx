import React, { useState, useEffect } from 'react';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { toggleBookmark, isClipBookmarked } from '../lib/bookmarkService';
import { getCurrentUser } from '../lib/auth';

interface BookmarkButtonProps {
  clipId: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  onBookmarkChange?: (isBookmarked: boolean) => void;
  className?: string;
}

const BookmarkButton: React.FC<BookmarkButtonProps> = ({ 
  clipId, 
  size = 'md', 
  showText = false,
  onBookmarkChange,
  className = ''
}) => {
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6'
  };

  const buttonSizeClasses = {
    sm: 'p-1.5',
    md: 'p-2',
    lg: 'p-3'
  };

  // Check authentication and bookmark status
  useEffect(() => {
    const checkAuthAndBookmark = async () => {
      try {
        setIsCheckingAuth(true);
        const user = await getCurrentUser();
        
        if (user) {
          setIsAuthenticated(true);
          // Check if clip is bookmarked
          const bookmarked = await isClipBookmarked(clipId);
          setIsBookmarked(bookmarked);
        } else {
          setIsAuthenticated(false);
          setIsBookmarked(false);
        }
      } catch (error) {
        console.error('Error checking auth/bookmark status:', error);
        setIsAuthenticated(false);
        setIsBookmarked(false);
      } finally {
        setIsCheckingAuth(false);
      }
    };

    checkAuthAndBookmark();
  }, [clipId]);

  const handleToggleBookmark = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated || isLoading) return;

    setIsLoading(true);
    try {
      const newBookmarkStatus = await toggleBookmark(clipId);
      setIsBookmarked(newBookmarkStatus);
      onBookmarkChange?.(newBookmarkStatus);
    } catch (error) {
      console.error('Error toggling bookmark:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Don't render if not authenticated or still checking
  if (!isAuthenticated || isCheckingAuth) {
    return null;
  }

  return (
    <button
      onClick={handleToggleBookmark}
      disabled={isLoading}
      className={`
        ${buttonSizeClasses[size]} 
        ${isBookmarked 
          ? 'bg-bickqr-yellow/20 text-bickqr-yellow border-bickqr-yellow/30 hover:bg-bickqr-yellow/30' 
          : 'bg-gray-800/60 text-gray-400 border-gray-700/30 hover:bg-gray-700/60 hover:text-gray-300'
        }
        rounded-lg border transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed
        flex items-center gap-2 ${className}
      `}
      title={isBookmarked ? 'Remove from saved' : 'Save for later'}
    >
      {isLoading ? (
        <div className={`${sizeClasses[size]} animate-spin rounded-full border border-current border-t-transparent`} />
      ) : isBookmarked ? (
        <BookmarkCheck className={sizeClasses[size]} />
      ) : (
        <Bookmark className={sizeClasses[size]} />
      )}
      
      {showText && (
        <span className="text-sm font-medium">
          {isBookmarked ? 'Saved' : 'Save'}
        </span>
      )}
    </button>
  );
};

export default BookmarkButton;