import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Hash } from 'lucide-react';
import Logo from '../components/Logo';
import ClipCard from '../components/ClipCard';
import { getClipsByTag, Clip } from '../lib/supabase';

const TagPage: React.FC = () => {
  const { tag } = useParams<{ tag: string }>();
  const [clips, setClips] = useState<Clip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchClips = async () => {
      if (!tag) return;
      
      try {
        setLoading(true);
        setError(null);
        const data = await getClipsByTag(tag);
        setClips(data);
      } catch (err) {
        console.error('Error fetching clips by tag:', err);
        setError('Failed to load clips');
      } finally {
        setLoading(false);
      }
    };

    fetchClips();
  }, [tag]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white">
        <div className="container mx-auto px-6 py-8">
          <Link to="/" className="inline-block mb-8">
            <Logo size="md" />
          </Link>
          <div className="text-center py-16">
            <div className="inline-flex items-center gap-3 px-6 py-3 bg-gray-900/50 backdrop-blur-sm rounded-2xl border border-gray-700/30">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-bickqr-red"></div>
              <span className="text-gray-300">Loading bicks...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white">
        <div className="container mx-auto px-6 py-8">
          <Link to="/" className="inline-block mb-8">
            <Logo size="md" />
          </Link>
          <div className="text-center py-16">
            <div className="max-w-md mx-auto p-6 bg-red-900/20 backdrop-blur-sm border border-red-500/30 rounded-2xl">
              <p className="text-red-300 mb-4">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="px-6 py-2 bg-gradient-to-r from-bickqr-red to-bickqr-red-hover text-white rounded-xl hover:shadow-lg transition-all duration-200"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white">
      {/* Animated background elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-2 h-2 bg-bickqr-yellow/20 rounded-full animate-pulse"></div>
        <div className="absolute top-40 right-20 w-1 h-1 bg-bickqr-red/30 rounded-full animate-pulse delay-1000"></div>
        <div className="absolute bottom-32 left-1/4 w-1.5 h-1.5 bg-bickqr-yellow/15 rounded-full animate-pulse delay-500"></div>
      </div>

      <div className="relative z-10 container mx-auto px-6 py-8">
        <Link to="/" className="inline-block mb-8 group">
          <div className="transition-transform duration-200 group-hover:scale-105">
            <Logo size="md" />
          </div>
        </Link>

        <div className="max-w-5xl mx-auto">
          {/* Enhanced header */}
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
                <Hash className="w-6 h-6 text-bickqr-yellow" />
                <h1 className="text-3xl md:text-4xl font-bold text-white">
                  {tag}
                </h1>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="px-4 py-2 bg-gray-900/50 backdrop-blur-sm rounded-xl border border-gray-700/30">
                <span className="text-gray-300">
                  <span className="font-semibold text-white">{clips.length}</span> bick{clips.length !== 1 ? 's' : ''} found
                </span>
              </div>
              
              {clips.length > 0 && (
                <div className="px-4 py-2 bg-gradient-to-r from-bickqr-red/10 to-bickqr-yellow/10 backdrop-blur-sm rounded-xl border border-bickqr-yellow/20">
                  <span className="text-bickqr-yellow font-medium">Popular tag</span>
                </div>
              )}
            </div>
          </div>

          {/* Clips Grid - Maximum 2 columns with responsive single column */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-6xl mx-auto">
            {clips.map((clip, index) => (
              <div
                key={clip.id}
                className="animate-fade-in w-full"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <ClipCard 
                  clip={clip} 
                  variant={index === 0 ? 'featured' : 'default'}
                />
              </div>
            ))}
          </div>

          {/* Empty State */}
          {clips.length === 0 && (
            <div className="text-center py-16">
              <div className="max-w-md mx-auto">
                <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-gray-800 to-gray-900 rounded-full flex items-center justify-center">
                  <Hash className="w-12 h-12 text-gray-600" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-4">
                  No bicks found with #{tag}
                </h3>
                <p className="text-gray-400 mb-6">
                  Be the first to create a bick with this tag!
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Link 
                    to="/" 
                    className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-bickqr-red to-bickqr-yellow text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-200"
                  >
                    Create First Bick
                  </Link>
                  <Link 
                    to="/explore" 
                    className="inline-flex items-center gap-2 px-6 py-3 bg-gray-800 hover:bg-gray-700 text-white font-semibold rounded-xl transition-all duration-200"
                  >
                    Browse All Bicks
                  </Link>
                </div>
              </div>
            </div>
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
      `}</style>
    </div>
  );
};

export default TagPage;