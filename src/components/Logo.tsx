import React from 'react';
import { Quote } from 'lucide-react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

const Logo: React.FC<LogoProps> = ({ size = 'md', showText = true }) => {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8'
  };

  const textSizeClasses = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-4xl'
  };

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center">
        <Quote className={`${sizeClasses[size]} text-bickqr-red`} />
        <Quote className={`${sizeClasses[size]} text-bickqr-yellow scale-x-[-1]`} />
      </div>
      {showText && (
        <span className={`${textSizeClasses[size]} font-bold text-bickqr-red`}>
          Bickqr
        </span>
      )}
    </div>
  );
};

export default Logo;