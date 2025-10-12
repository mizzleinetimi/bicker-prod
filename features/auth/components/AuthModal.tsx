import { signIn, signUp } from "@/lib/auth";
import { AlertCircle, CheckCircle, Eye, EyeOff, Lock, Mail, User, X } from "lucide-react";
import { useState } from "react";

interface AuthModalProps {
    isOpen: boolean;
    onClose: () => void;
    mode: 'signin' | 'signup';
    onSuccess?: () => void;
}

const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, mode: initialMode, onSuccess }) => {
    const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [username, setUsername] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const resetForm = () => {
        setEmail('');
        setPassword('');
        setUsername('');
        setShowPassword(false);
        setError(null);
        setSuccess(null);
        setIsLoading(false);
    };

    const handleClose = () => {
        resetForm();
        onClose();
    };

    const handleModeSwitch = (newMode: 'signin' | 'signup') => {
        setMode(newMode);
        setError(null);
        setSuccess(null);
    };

    const validateForm = (): string | null => {
        if (!email.trim()) return 'Email is required';
        if (!email.includes('@')) return 'Please enter a valid email';
        if (!password.trim()) return 'Password is required';
        if (password.length < 6) return 'Password must be at least 6 characters';
        if (mode === 'signup' && username.trim() && username.length < 2) {
            return 'Username must be at least 2 characters';
        }
        return null;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const validationError = validateForm();
        if (validationError) {
            setError(validationError);
            return;
        }

        setIsLoading(true);
        setError(null);
        setSuccess(null);

        try {
            if (mode === 'signup') {
                await signUp(email.trim(), password, username.trim() || undefined);
                setSuccess('Account created successfully! Please check your email to verify your account.');
                setTimeout(() => {
                    handleClose();
                    onSuccess?.();
                }, 2000);
            } else {
                await signIn(email.trim(), password);
                setSuccess('Signed in successfully!');
                setTimeout(() => {
                    handleClose();
                    onSuccess?.();
                }, 1000);
            }
        } catch (err: any) {
            console.error('Auth error:', err);

            let errorMessage = 'An unexpected error occurred';

            if (err.message) {
                if (err.message.includes('Invalid login credentials')) {
                    errorMessage = 'Invalid email or password';
                } else if (err.message.includes('User already registered')) {
                    errorMessage = 'An account with this email already exists';
                } else if (err.message.includes('Email not confirmed')) {
                    errorMessage = 'Please check your email and click the confirmation link';
                } else if (err.message.includes('Password should be at least 6 characters')) {
                    errorMessage = 'Password must be at least 6 characters';
                } else {
                    errorMessage = err.message;
                }
            }

            setError(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div className="bg-gray-900 rounded-2xl shadow-lg w-full max-w-md">
                <div className="p-6">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-2xl font-bold text-white">
                            {mode === 'signup' ? 'Create Account' : 'Sign In'}
                        </h2>
                        <button
                            onClick={handleClose}
                            className="text-gray-400 hover:text-white transition-colors"
                            disabled={isLoading}
                        >
                            <X className="w-6 h-6" />
                        </button>
                    </div>

                    {error && (
                        <div className="mb-4 p-3 bg-red-900/50 border border-red-500 rounded-xl text-red-200 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 flex-shrink-0" />
                            <span className="text-sm">{error}</span>
                        </div>
                    )}

                    {success && (
                        <div className="mb-4 p-3 bg-green-900/50 border border-green-500 rounded-xl text-green-200 flex items-center gap-2">
                            <CheckCircle className="w-4 h-4 flex-shrink-0" />
                            <span className="text-sm">{success}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {/* Email Field */}
                        <div>
                            <label htmlFor="email" className="block text-sm font-medium text-white mb-2">
                                Email
                            </label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                                <input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="Enter your email"
                                    className="w-full pl-10 pr-3 py-2 bg-gray-800 text-white rounded-xl border border-gray-700 focus:border-bickqr-yellow focus:outline-none"
                                    required
                                    disabled={isLoading}
                                />
                            </div>
                        </div>

                        {/* Username Field (Sign Up Only) */}
                        {mode === 'signup' && (
                            <div>
                                <label htmlFor="username" className="block text-sm font-medium text-white mb-2">
                                    Username (optional)
                                </label>
                                <div className="relative">
                                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                                    <input
                                        id="username"
                                        type="text"
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        placeholder="Choose a username"
                                        className="w-full pl-10 pr-3 py-2 bg-gray-800 text-white rounded-xl border border-gray-700 focus:border-bickqr-yellow focus:outline-none"
                                        disabled={isLoading}
                                    />
                                </div>
                                <p className="text-xs text-gray-400 mt-1">
                                    If not provided, we'll use the part before @ in your email
                                </p>
                            </div>
                        )}

                        {/* Password Field */}
                        <div>
                            <label htmlFor="password" className="block text-sm font-medium text-white mb-2">
                                Password
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter your password"
                                    className="w-full pl-10 pr-10 py-2 bg-gray-800 text-white rounded-xl border border-gray-700 focus:border-bickqr-yellow focus:outline-none"
                                    required
                                    disabled={isLoading}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white"
                                    disabled={isLoading}
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            {mode === 'signup' && (
                                <p className="text-xs text-gray-400 mt-1">
                                    Must be at least 6 characters
                                </p>
                            )}
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {isLoading ? (
                                <>
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                    {mode === 'signup' ? 'Creating Account...' : 'Signing In...'}
                                </>
                            ) : (
                                mode === 'signup' ? 'Create Account' : 'Sign In'
                            )}
                        </button>
                    </form>

                    {/* Mode Switch */}
                    <div className="mt-6 text-center">
                        <p className="text-gray-400 text-sm">
                            {mode === 'signup' ? 'Already have an account?' : "Don't have an account?"}
                            <button
                                onClick={() => handleModeSwitch(mode === 'signup' ? 'signin' : 'signup')}
                                className="ml-1 text-bickqr-yellow hover:text-bickqr-red transition-colors font-medium"
                                disabled={isLoading}
                            >
                                {mode === 'signup' ? 'Sign In' : 'Sign Up'}
                            </button>
                        </p>
                    </div>

                    {/* Benefits for Sign Up */}
                    {mode === 'signup' && (
                        <div className="mt-6 p-4 bg-gray-800/50 rounded-xl border border-gray-700">
                            <h3 className="text-sm font-semibold text-white mb-2">Account Benefits:</h3>
                            <ul className="text-xs text-gray-300 space-y-1">
                                <li>• Unlimited bick creation</li>
                                <li>• Your username on all your bicks</li>
                                <li>• Track your bick views and popularity</li>
                                <li>• Manage and edit your content</li>
                            </ul>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AuthModal