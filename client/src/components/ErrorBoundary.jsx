import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || '' };
  }

  componentDidCatch(error, info) {
    // Keep this lightweight; production should not expose stack traces to users.
    console.error('OSRTY UI error:', error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="page-shell animate-page-in py-12">
        <div className="mx-auto max-w-2xl osrty-card text-center">
          <div className="cross-crest mx-auto mb-4">✝</div>
          <p className="eyebrow">OSRTY</p>
          <h1 className="font-display text-2xl font-bold text-deepblue mb-2">حصل خطأ غير متوقع</h1>
          <p className="text-sm text-ink/60 mb-6">الصفحة لم تستطع إكمال العرض. جرّب إعادة المحاولة، ولو تكرر الخطأ أعد تحميل الموقع.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button className="osrty-btn-primary" onClick={this.handleRetry}>إعادة المحاولة</button>
            <button className="osrty-btn-outline" onClick={() => window.location.reload()}>إعادة تحميل الموقع</button>
          </div>
          {import.meta.env.DEV && this.state.message ? (
            <pre className="mt-5 text-left text-xs bg-black/5 rounded-xl p-3 overflow-auto whitespace-pre-wrap">{this.state.message}</pre>
          ) : null}
        </div>
      </div>
    );
  }
}
