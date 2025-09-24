import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, TrendingUp, Clock, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import Header from '../components/Header';
import ClipCard from '../components/ClipCard';
import { getClips, searchClips, Clip } from '../lib/supabase';
import { getTrendingClips } from '../lib/clipService';

const CLIPS_PER_PAGE = 12;

const Explore: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'latest' | 'trending'>('latest');
  const [clips, setClips] = useState<Clip[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalClips, setTotalClips] = useState(0);

  const fetchClips = async (page: number, isNewSearch = false) => {
    try {
      if (page === 1) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }
      setError(null);
      
      const offset = (page - 1) * CLIPS_PER_PAGE;
      let data: Clip[];
      
      if (searchQuery.trim()) {
        // For search, we get all results and paginate client-side
        if (page === 1 || isNewSearch) {
          data = await searchClips(searchQuery);
          setTotalClips(data.length);
          // Get only the clips for current page
          const startIndex = offset;
          const endIndex = startIndex + CLIPS_PER_PAGE;
          data = data.slice(startIndex, endIndex);
          setHasMore(endIndex < totalClips);
        } else {
          // For subsequent pages of search results
          const allResults = await searchClips(searchQuery);
          const startIndex = offset;
          const endIndex = startIndex + CLIPS_PER_PAGE;
          data = allResults.slice(startIndex, endIndex);
          setHasMore(endIndex < allResults.length);
        }
      } else if (activeTab === 'trending') {
        // For trending, we limit to a reasonable number
        data = await getTrendingClips(Math.min(100, page * CLIPS_PER_PAGE));
        // Get only the clips for current page
        const startIndex = offset;
        const endIndex = startIndex + CLIPS_PER_PAGE;
        data = data.slice(startIndex, endIndex);
        setHasMore(data.length === CLIPS_PER_PAGE && page * CLIPS_PER_PAGE < 100);
      } else {
        // For latest clips
        data = await getClips(CLIPS_PER_PAGE, offset);
        setHasMore(data.length === CLIPS_PER_PAGE);
      }
      
      if (page === 1 || isNewSearch) {
        setClips(data);
      } else {
        setClips(prev => [...prev, ...data]);
      }
      
    } catch (err) {
      console.error('Error fetching clips:', err);
      setError('Failed to load clips');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
    setClips([]);
    setHasMore(true);
    fetchClips(1, true);
  }, [activeTab, searchQuery]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handleLoadMore = () => {
    if (!loadingMore && hasMore) {
      const nextPage = currentPage + 1;
      setCurrentPage(nextPage);
      fetchClips(nextPage);
    }
  };

  const handleTabChange = (tab: 'latest' | 'trending') => {
    setActiveTab(tab);
  };

  return (
    <>
      <Header />
      
      <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white">
        {/* Animated background elements */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 left-10 w-2 h-2 bg-bickqr-yellow/20 rounded-full animate-pulse"></div>
          <div className="absolute top-40 right-20 w-1 h-1 bg-bickqr-red/30 rounded-full animate-pulse delay-1000"></div>
          <div className="absolute bottom-32 left-1/4 w-1.5 h-1.5 bg-bickqr-yellow/15 rounded-full animate-pulse delay-500"></div>
          <div className="absolute bottom-20 right-10 w-1 h-1 bg-bickqr-red/25 rounded-full animate-pulse delay-700"></div>
        </div>

        <div className="relative z-10 container mx-auto px-6 py-8">
          <div className="max-w-5xl mx-auto">
            {/* Enhanced header */}
            <div className="text-center mb-12">
              <h1 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-white via-gray-100 to-white bg-clip-text text-transparent">
                Explore <span className="bg-gradient-to-r from-bickqr-red to-bickqr-yellow bg-clip-text text-transparent">Bicks</span>
              </h1>
              <p className="text-xl text-gray-400 max-w-2xl mx-auto">
                Discover trending audio clips and find your next favorite sound
              </p>
            </div>

            {/* Enhanced search bar */}
            <div className="relative mb-8 max-w-2xl mx-auto">
              <div className="relative group">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5 group-focus-within:text-bickqr-yellow transition-colors duration-200" />
                <input
                  type="text"
                  placeholder="Search for audio clips, tags, or keywords..."
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 bg-gray-900/80 backdrop-blur-sm text-white rounded-2xl border border-gray-700/50 focus:border-bickqr-yellow focus:outline-none focus:ring-2 focus:ring-bickqr-yellow/20 transition-all duration-200 placeholder-gray-500"
                />
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-bickqr-red/10 via-transparent to-bickqr-yellow/10 opacity-0 group-focus-within:opacity-100 transition-opacity duration-300 pointer-events-none" />
              </div>
            </div>

            {/* Tab pills */}
            {!searchQuery && (
              <div className="flex justify-center mb-8">
                <div className="flex gap-2 p-1 bg-gray-900/50 backdrop-blur-sm rounded-2xl border border-gray-700/30">
                  <button
                    onClick={() => handleTabChange('latest')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition-all duration-200 ${
                      activeTab === 'latest'
                        ? 'bg-gradient-to-r from-bickqr-red to-bickqr-red-hover text-white shadow-lg'
                        : 'text-gray-300 hover:text-white hover:bg-gray-800/50'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    Latest
                  </button>
                  <button
                    onClick={() => handleTabChange('trending')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition-all duration-200 ${
                      activeTab === 'trending'
                        ? 'bg-gradient-to-r from-bickqr-red to-bickqr-red-hover text-white shadow-lg'
                        : 'text-gray-300 hover:text-white hover:bg-gray-800/50'
                    }`}
                  >
                    <TrendingUp className="w-4 h-4" />
                    Trending
                  </button>
                </div>
              </div>
            )}

            {/* Loading State */}
            {loading && (
              <div className="text-center py-16">
                <div className="inline-flex items-center gap-3 px-6 py-3 bg-gray-900/50 backdrop-blur-sm rounded-2xl border border-gray-700/30">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-bickqr-red"></div>
                  <span className="text-gray-300">Loading amazing bicks...</span>
                </div>
              </div>
            )}

            {/* Error State */}
            {error && (
              <div className="text-center py-16">
                <div className="max-w-md mx-auto p-6 bg-red-900/20 backdrop-blur-sm border border-red-500/30 rounded-2xl">
                  <p className="text-red-300 mb-4">{error}</p>
                  <button
                    onClick={() => {
                      setCurrentPage(1);
                      fetchClips(1, true);
                    }}
                    className="px-6 py-2 bg-gradient-to-r from-bickqr-red to-bickqr-red-hover text-white rounded-xl hover:shadow-lg transition-all duration-200"
                  >
                    Try Again
                  </button>
                </div>
              </div>
            )}

            {/* Results */}
            {!loading && !error && (
              <>
                {searchQuery && (
                  <div className="mb-8 p-4 bg-gray-900/30 backdrop-blur-sm rounded-2xl border border-gray-700/20">
                    <p className="text-gray-300">
                      <span className="font-semibold text-white">{clips.length}</span> result{clips.length !== 1 ? 's' : ''} for 
                      <span className="text-bickqr-yellow font-semibold"> "{searchQuery}"</span>
                      {totalClips > clips.length && (
                        <span className="text-gray-400"> (showing {clips.length} of {totalClips})</span>
                      )}
                    </p>
                  </div>
                )}

                {/* Clips Grid - Always 2 columns regardless of screen size */}
                <div className="grid grid-cols-2 gap-6 max-w-6xl mx-auto">
                  {clips.map((clip, index) => (
                    <div
                      key={clip.id}
                      className="animate-fade-in w-full"
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <ClipCard 
                        clip={clip} 
                        variant={activeTab === 'trending' && index === 0 ? 'featured' : 'default'}
                        showTrending={activeTab === 'trending' && index < 3}
                      />
                    </div>
                  ))}
                </div>

                {/* Load More Button */}
                {hasMore && clips.length > 0 && (
                  <div className="text-center mt-12">
                    <button
                      onClick={handleLoadMore}
                      disabled={loadingMore}
                      className="inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-bickqr-red to-bickqr-yellow text-white font-semibold rounded-2xl hover:shadow-lg hover:scale-105 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                    >
                      {loadingMore ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Loading more bicks...
                        </>
                      ) : (
                        <>
                          <ChevronRight className="w-5 h-5" />
                          Load More Bicks
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* End of results indicator */}
                {!hasMore && clips.length > 0 && (
                  <div className="text-center mt-12 py-8">
                    <div className="inline-flex items-center gap-2 px-6 py-3 bg-gray-900/30 backdrop-blur-sm rounded-2xl border border-gray-700/20">
                      <span className="text-gray-400">🎉</span>
                      <span className="text-gray-300">You've seen all the bicks!</span>
                    </div>
                  </div>
                )}

                {/* Empty State */}
                {clips.length === 0 && (
                  <div className="text-center py-16">
                    <div className="max-w-md mx-auto">
                      <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-gray-800 to-gray-900 rounded-full flex items-center justify-center">
                        <Search className="w-12 h-12 text-gray-600" />
                      </div>
                      <h3 className="text-2xl font-bold text-white mb-4">
                        {searchQuery 
                          ? `No bicks found for "${searchQuery}"`
                          : 'No bicks found'
                        }
                      </h3>
                      <p className="text-gray-400 mb-6">
                        {searchQuery 
                          ? 'Try searching with different keywords or browse all bicks'
                          : 'Be the first to create an amazing audio clip!'
                        }
                      </p>
                      <Link 
                        to="/" 
                        className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-bickqr-red to-bickqr-yellow text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-200"
                      >
                        Create the first one!
                      </Link>
                    </div>
                  </div>
                )}
              </>
            )}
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
          
          .line-clamp-2 {
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
          }
        `}</style>
      </div>
    </>
  );
};

export default Explore;