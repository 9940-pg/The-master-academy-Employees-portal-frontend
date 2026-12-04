import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

export function NotFoundPage() {
  useEffect(() => {
    document.title = 'Page not found | The Master Academy';
  }, []);

  return (
    <div className="min-h-[100dvh] academy-page-bg flex items-center justify-center p-6">
      <div className="w-full max-w-md academy-card p-8 text-center space-y-5">
        <div className="flex justify-center">
          <BrandLogo size="lg" />
        </div>
        <div className="w-12 h-12 rounded-2xl bg-academy-pill-purpleBg border border-academy-border text-academy-accent mx-auto flex items-center justify-center">
          <Compass className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-academy-accent">404</p>
          <h1 className="text-2xl font-bold text-academy-text">Page not found</h1>
          <p className="text-xs text-academy-muted leading-relaxed">
            The link you followed may have moved or you may not have access to that view.
          </p>
        </div>
        <Link to="/dashboard" className="academy-btn-primary h-11 px-7 text-xs">
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}

