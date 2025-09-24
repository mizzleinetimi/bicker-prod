import React from 'react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo';

const Legal: React.FC = () => {
  return (
    <div className="min-h-screen bg-bickqr-dark text-white">
      <div className="container mx-auto px-6 py-8">
        <Link to="/" className="inline-block mb-8">
          <Logo size="md" />
        </Link>

        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Terms of Service</h1>

          <div className="prose prose-invert max-w-none">
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4 text-bickqr-yellow">1. Acceptance of Terms</h2>
              <p className="text-gray-300 leading-relaxed">
                By accessing and using Bickqr, you accept and agree to be bound by the terms and provision of this agreement.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4 text-bickqr-yellow">2. Content Ownership</h2>
              <p className="text-gray-300 leading-relaxed mb-4">
                You retain ownership of any content you upload to Bickqr. However, by uploading content, you grant Bickqr a non-exclusive, worldwide, royalty-free license to use, display, and distribute your content.
              </p>
              <p className="text-gray-300 leading-relaxed">
                You represent and warrant that you own or have the necessary rights to all content you upload.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4 text-bickqr-yellow">3. Prohibited Content</h2>
              <p className="text-gray-300 leading-relaxed mb-4">
                You may not upload content that:
              </p>
              <ul className="list-disc list-inside text-gray-300 space-y-2 ml-4">
                <li>Violates any applicable laws or regulations</li>
                <li>Infringes on intellectual property rights</li>
                <li>Contains hate speech, harassment, or discriminatory content</li>
                <li>Is sexually explicit or contains nudity</li>
                <li>Promotes violence or illegal activities</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4 text-bickqr-yellow">4. Service Limitations</h2>
              <p className="text-gray-300 leading-relaxed mb-4">
                Bickqr imposes the following limitations:
              </p>
              <ul className="list-disc list-inside text-gray-300 space-y-2 ml-4">
                <li>Audio clips are limited to 10 seconds maximum</li>
                <li>Video uploads are limited to 30 MB</li>
                <li>Rate limiting applies: 3 uploads per IP address per hour</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4 text-bickqr-yellow">5. Watermarking</h2>
              <p className="text-gray-300 leading-relaxed">
                All audio clips processed through Bickqr will include an audible watermark and metadata identifying the content as created with Bickqr.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4 text-bickqr-yellow">6. Privacy</h2>
              <p className="text-gray-300 leading-relaxed">
                We collect minimal personal information and do not sell your data to third parties. All uploaded content becomes publicly accessible through our platform.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4 text-bickqr-yellow">7. Disclaimer</h2>
              <p className="text-gray-300 leading-relaxed">
                Bickqr is provided "as is" without any warranties. We are not liable for any damages arising from your use of the service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4 text-bickqr-yellow">8. Contact</h2>
              <p className="text-gray-300 leading-relaxed">
                For questions about these terms, please contact us at legal@bickqr.com
              </p>
            </section>
          </div>

          <div className="mt-12 pt-8 border-t border-gray-800">
            <p className="text-gray-400 text-sm">
              Last updated: January 1, 2025
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Legal;