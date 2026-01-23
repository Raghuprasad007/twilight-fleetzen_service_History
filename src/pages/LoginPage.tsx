
import { Auth } from '@supabase/auth-ui-react';
import { ThemeSupa } from '@supabase/auth-ui-shared';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import { Truck, Route, MapPin, Clock } from 'lucide-react';
import { useEffect } from 'react';

const LoginPage = () => {
    const { user, loading } = useAuth();

    console.log('🔐 LoginPage render:', { user: !!user, loading });

    useEffect(() => {
        const root = window.document.documentElement;
        const wasDark = root.classList.contains('dark');

        root.classList.remove('dark');
        root.classList.add('light');

        return () => {
            root.classList.remove('light');
            if (wasDark) {
                root.classList.add('dark');
            }
        };
    }, []);

    if (loading) {
        console.log('⏳ LoginPage: Still loading...');
        return <div>Loading...</div>
    }

    if (user) {
        console.log('✅ LoginPage: User found, redirecting to /trips');
        return <Navigate to="/trips" replace />;
    }

    console.log('🔑 LoginPage: No user, showing login form');

    return (
        <div className="relative flex items-center justify-center min-h-screen bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: "url('/Twbus.jpg')" }}>
            {/* Dark overlay for better text readability */}
            {/* <div className="absolute inset-0 bg-black/5"></div> */}

            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm"></div>


            <div className="relative w-full max-w-md mx-4 p-6 md:p-8 space-y-6 md:space-y-8 bg-white rounded-lg shadow-lg z-10">
                <div className="flex flex-col items-center">
                    <Truck className="h-10 w-10 text-primary mb-4" />
                    <h1 className="text-2xl font-bold text-center text-foreground">
                        Sign in to Twilight FleetZen
                    </h1>
                </div>
                <Auth
                    supabaseClient={supabase}
                    appearance={{
                        theme: ThemeSupa,
                        variables: {
                            default: {
                                colors: {
                                    brand: '#2563eb', // tailwind blue-600
                                    brandAccent: '#1d4ed8', // tailwind blue-700
                                },
                            },
                        },
                    }}
                    theme="light"
                    providers={[]}
                    view="sign_in"
                    showLinks={false}
                />
            </div>
        </div>
    );
};

export default LoginPage;
