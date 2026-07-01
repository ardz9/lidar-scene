import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
}

interface State {
    hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
    state: State = { hasError: false };

    static getDerivedStateFromError(): State {
        return { hasError: true };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
        console.error('Canvas crashed', error, errorInfo.componentStack);
    }

    render(): ReactNode {
        if (this.state.hasError) {
            return this.props.fallback ?? (
                <div 
                    style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'grid',
                        placeItems: 'center',
                        color: 'red',
                        fontSize: 14,
                    }}
                >
                    Something went wrong. Check the console for details. Refresh the page to try again.
                </div>
            );
        }

        return this.props.children;
    }
}

