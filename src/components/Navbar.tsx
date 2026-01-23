import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Truck,
  Route,
  Users,
  Map,
  Fuel,
  Shield,
  Menu,
  X,
  Sun,
  Moon,
  ChevronRight,
  ChevronDown,
  Settings,
  LogOut,
  ClipboardList,
  AlertTriangle,
  FileText,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

// Component for the navbar.
const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isDriversExpanded, setIsDriversExpanded] = useState(false);
  const [isTripsExpanded, setIsTripsExpanded] = useState(false);
  const [isInspectionsExpanded, setIsInspectionsExpanded] = useState(false);

  const [isPerformanceExpanded, setIsPerformanceExpanded] = useState(false);
  const [isFuelExpanded, setIsFuelExpanded] = useState(false);

  const location = useLocation();
  const { user, name, signOut, role } = useAuth();

  // Close mobile menu when route changes
  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  // Handle theme toggle - default to light mode
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');

    if (savedTheme === 'dark') {
      setIsDarkMode(true);
      document.documentElement.classList.add('dark');
    } else {
      setIsDarkMode(false);
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, []);

  const toggleSidebar = () => setIsOpen(!isOpen);

  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode);
    if (isDarkMode) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    }
  };

  const navItems = [
    { title: 'Dashboard', path: '/dashboard', icon: BarChart3 },
    { title: 'Vehicles', path: '/vehicles', icon: Truck },
    { title: 'Routes', path: '/routes', icon: Route },
    { title: 'Compliance', path: '/compliance', icon: Shield },
    { title: 'Issues', path: '/issues', icon: AlertTriangle },
    { title: 'Insurance', path: '/insurance', icon: FileText },
  ];

  const fuelSubItems = [
    { title: 'Fuel Entries', path: '/fuel' },
    { title: 'Processed Entries', path: '/fuel/processed-entries' },
  ];

  const tripsSubItems = [
    { title: 'Trips List', path: '/trips' },
    { title: 'Bulk Update Trips', path: '/trips/bulk-update' },
  ];

  const driversSubItems = [
    { title: 'Drivers List', path: '/drivers' },
    { title: 'Helpers List', path: '/helpers' },
    // Hide Payouts and Manage Rules for Parking Incharges
    ...(role !== 'Parking Incharge' ? [
      { title: 'Payouts', path: '/drivers/payouts' },
      { title: 'Manage Rules', path: '/drivers/rules' },
    ] : []),
  ];

  const inspectionsSubItems = [
    { title: 'Submissions', path: '/inspections/schedules' },
    { title: 'Forms', path: '/inspections/forms' },
  ];

  const performanceSubItems = [
    { title: 'Redbus Ratings', path: '/performance/redbus-ratings' },
    { title: 'Fuel Consumption', path: '/performance/fuel-consumption' },
    { title: 'Service Fuel Avg', path: '/performance/service-fuel-avg' },
    { title: 'MG Fuel Savings', path: '/performance/mg-fuel-savings' },
    { title: 'Vehicle Performance', path: '/performance/vehicle-performance' },
    { title: 'Driver Performance', path: '/performance/driver-performance' },
  ];

  const isActive = (path: string) => {
    if (path === '/' && location.pathname === '/') return true;
    if (path !== '/' && location.pathname.startsWith(path)) return true;
    return false;
  };

  const isTripsActive = () => location.pathname.startsWith('/trips');

  const isDriversActive = () => {
    return location.pathname.startsWith('/drivers');
  };

  const isInspectionsActive = () => {
    return location.pathname.startsWith('/inspections');
  };


  const isPerformanceActive = () => {
    return location.pathname.startsWith('/performance');
  };

  const isFuelActive = () => {
    return location.pathname.startsWith('/fuel');
  };
  // Auto-expand sections if currently on their respective pages
  useEffect(() => {
    if (isDriversActive()) {
      setIsDriversExpanded(true);
    }
    if (isTripsActive()) {
      setIsTripsExpanded(true);
    }
    if (isInspectionsActive()) {
      setIsInspectionsExpanded(true);
    }

    if (isPerformanceActive()) {
      setIsPerformanceExpanded(true);
    }
    if (isFuelActive()) {
      setIsFuelExpanded(true);
    }
  }, [location.pathname]);

  return (
    <>
      {/* Mobile Navigation Toggle with improved animation */}
      <div className="fixed top-4 left-4 z-50 md:hidden">
        <button
          onClick={toggleSidebar}
          className="p-2 bg-white rounded-full shadow-md hover:bg-gray-50 transition-all active:scale-95 dark:bg-gray-800 dark:hover:bg-gray-700"
          aria-label="Toggle navigation"
        >
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Sidebar Navigation with improved animation and transitions */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-gray-900 border-r border-border shadow-lg transform transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full'
          } md:translate-x-0 flex flex-col h-full overflow-y-auto`}
      >
        <div className="p-4 border-b border-border flex items-center justify-between">
          <Link to="/vehicles" className="flex items-center space-x-2">
            <Truck className="h-6 w-6 text-agri-primary" />
            <span className="text-lg font-bold text-foreground">Twilight FleetZen</span>
          </Link>
          <button
            onClick={toggleTheme}
            className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Toggle theme"
          >
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`nav-link flex items-center space-x-3 py-3 px-4 rounded-lg transition-colors ${isActive(item.path)
                ? 'bg-agri-primary/10 text-agri-primary font-medium'
                : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-foreground'
                }`}
              onClick={() => setIsOpen(false)}
            >
              <item.icon className={`h-5 w-5 ${isActive(item.path) ? 'text-agri-primary' : ''}`} />
              <span>{item.title}</span>

              {isActive(item.path) && (
                <div className="ml-auto flex items-center">
                  <span className="h-2 w-2 rounded-full bg-agri-primary animate-pulse-slow"></span>
                </div>
              )}
            </Link>
          ))}

          {/* Trips Collapsible Section */}
          <Collapsible open={isTripsExpanded} onOpenChange={setIsTripsExpanded}>
            <CollapsibleTrigger className={`w-full nav-link flex items-center space-x-3 py-3 px-4 rounded-lg transition-colors ${isTripsActive()
              ? 'bg-agri-primary/10 text-agri-primary font-medium'
              : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-foreground'
              }`}>
              <Map className={`h-5 w-5 ${isTripsActive() ? 'text-agri-primary' : ''}`} />
              <span>Trips</span>
              <div className="ml-auto flex items-center">
                {isTripsActive() && (
                  <span className="h-2 w-2 rounded-full bg-agri-primary animate-pulse-slow mr-2"></span>
                )}
                {isTripsExpanded ? (
                  <ChevronDown className={`h-4 w-4 ${isTripsActive() ? 'text-agri-primary' : ''}`} />
                ) : (
                  <ChevronRight className={`h-4 w-4 ${isTripsActive() ? 'text-agri-primary' : ''}`} />
                )}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="ml-8 mt-1 space-y-1">
              {tripsSubItems.map((subItem) => (
                <Link
                  key={subItem.path}
                  to={subItem.path}
                  className={`block py-2 px-4 rounded-lg text-sm transition-colors ${location.pathname === subItem.path
                    ? 'bg-agri-primary/10 text-agri-primary font-medium'
                    : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-muted-foreground'
                    }`}
                  onClick={() => setIsOpen(false)}
                >
                  {subItem.title}
                </Link>
              ))}
            </CollapsibleContent>
          </Collapsible>

          {/* Inspections Collapsible Section */}
          <Collapsible open={isInspectionsExpanded} onOpenChange={setIsInspectionsExpanded}>
            <CollapsibleTrigger className={`w-full nav-link flex items-center space-x-3 py-3 px-4 rounded-lg transition-colors ${isInspectionsActive()
              ? 'bg-agri-primary/10 text-agri-primary font-medium'
              : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-foreground'
              }`}>
              <ClipboardList className={`h-5 w-5 ${isInspectionsActive() ? 'text-agri-primary' : ''}`} />
              <span>Inspections</span>
              <div className="ml-auto flex items-center">
                {isInspectionsActive() && (
                  <span className="h-2 w-2 rounded-full bg-agri-primary animate-pulse-slow mr-2"></span>
                )}
                {isInspectionsExpanded ? (
                  <ChevronDown className={`h-4 w-4 ${isInspectionsActive() ? 'text-agri-primary' : ''}`} />
                ) : (
                  <ChevronRight className={`h-4 w-4 ${isInspectionsActive() ? 'text-agri-primary' : ''}`} />
                )}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="ml-8 mt-1 space-y-1">
              {inspectionsSubItems.map((subItem) => (
                <Link
                  key={subItem.path}
                  to={subItem.path}
                  className={`block py-2 px-4 rounded-lg text-sm transition-colors ${location.pathname === subItem.path
                    ? 'bg-agri-primary/10 text-agri-primary font-medium'
                    : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-muted-foreground'
                    }`}
                  onClick={() => setIsOpen(false)}
                >
                  {subItem.title}
                </Link>
              ))}
            </CollapsibleContent>
          </Collapsible>


          {/* Fuel Collapsible Section */}
          <Collapsible open={isFuelExpanded} onOpenChange={setIsFuelExpanded}>
            <CollapsibleTrigger className={`w-full nav-link flex items-center space-x-3 py-3 px-4 rounded-lg transition-colors ${isFuelActive()
              ? 'bg-agri-primary/10 text-agri-primary font-medium'
              : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-foreground'
              }`}>
              <Fuel className={`h-5 w-5 ${isFuelActive() ? 'text-agri-primary' : ''}`} />
              <span>Fuel</span>
              <div className="ml-auto flex items-center">
                {isFuelActive() && (
                  <span className="h-2 w-2 rounded-full bg-agri-primary animate-pulse-slow mr-2"></span>
                )}
                {isFuelExpanded ? (
                  <ChevronDown className={`h-4 w-4 ${isFuelActive() ? 'text-agri-primary' : ''}`} />
                ) : (
                  <ChevronRight className={`h-4 w-4 ${isFuelActive() ? 'text-agri-primary' : ''}`} />
                )}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="ml-8 mt-1 space-y-1">
              {fuelSubItems.map((subItem) => (
                <Link
                  key={subItem.path}
                  to={subItem.path}
                  className={`block py-2 px-4 rounded-lg text-sm transition-colors ${location.pathname === subItem.path
                    ? 'bg-agri-primary/10 text-agri-primary font-medium'
                    : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-muted-foreground'
                    }`}
                  onClick={() => setIsOpen(false)}
                >
                  {subItem.title}
                </Link>
              ))}
            </CollapsibleContent>
          </Collapsible>

          {/* Performance Collapsible Section */}
          <Collapsible open={isPerformanceExpanded} onOpenChange={setIsPerformanceExpanded}>
            <CollapsibleTrigger className={`w-full nav-link flex items-center space-x-3 py-3 px-4 rounded-lg transition-colors ${isPerformanceActive()
              ? 'bg-agri-primary/10 text-agri-primary font-medium'
              : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-foreground'
              }`}>
              <BarChart3 className={`h-5 w-5 ${isPerformanceActive() ? 'text-agri-primary' : ''}`} />
              <span>Performance</span>
              <div className="ml-auto flex items-center">
                {isPerformanceActive() && (
                  <span className="h-2 w-2 rounded-full bg-agri-primary animate-pulse-slow mr-2"></span>
                )}
                {isPerformanceExpanded ? (
                  <ChevronDown className={`h-4 w-4 ${isPerformanceActive() ? 'text-agri-primary' : ''}`} />
                ) : (
                  <ChevronRight className={`h-4 w-4 ${isPerformanceActive() ? 'text-agri-primary' : ''}`} />
                )}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="ml-8 mt-1 space-y-1">
              {performanceSubItems.map((subItem) => (
                <Link
                  key={subItem.path}
                  to={subItem.path}
                  className={`block py-2 px-4 rounded-lg text-sm transition-colors ${location.pathname === subItem.path
                    ? 'bg-agri-primary/10 text-agri-primary font-medium'
                    : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-muted-foreground'
                    }`}
                  onClick={() => setIsOpen(false)}
                >
                  {subItem.title}
                </Link>
              ))}
            </CollapsibleContent>
          </Collapsible>

          {/* Staffs Collapsible Section */}
          <Collapsible open={isDriversExpanded} onOpenChange={setIsDriversExpanded}>
            <CollapsibleTrigger className={`w-full nav-link flex items-center space-x-3 py-3 px-4 rounded-lg transition-colors ${isDriversActive()
              ? 'bg-agri-primary/10 text-agri-primary font-medium'
              : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-foreground'
              }`}>
              <Users className={`h-5 w-5 ${isDriversActive() ? 'text-agri-primary' : ''}`} />
              <span>Staffs</span>
              <div className="ml-auto flex items-center">
                {isDriversActive() && (
                  <span className="h-2 w-2 rounded-full bg-agri-primary animate-pulse-slow mr-2"></span>
                )}
                {isDriversExpanded ? (
                  <ChevronDown className={`h-4 w-4 ${isDriversActive() ? 'text-agri-primary' : ''}`} />
                ) : (
                  <ChevronRight className={`h-4 w-4 ${isDriversActive() ? 'text-agri-primary' : ''}`} />
                )}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="ml-8 mt-1 space-y-1">
              {driversSubItems.map((subItem) => (
                <Link
                  key={subItem.path}
                  to={subItem.path}
                  className={`block py-2 px-4 rounded-lg text-sm transition-colors ${location.pathname === subItem.path
                    ? 'bg-agri-primary/10 text-agri-primary font-medium'
                    : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-muted-foreground'
                    }`}
                  onClick={() => setIsOpen(false)}
                >
                  {subItem.title}
                </Link>
              ))}
            </CollapsibleContent>
          </Collapsible>
        </nav>

        <div className="p-4 border-t border-border">
          <div className="flex items-center space-x-3 px-3 py-2">
            <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center">
              <span className="text-sm font-medium">{name?.charAt(0).toUpperCase()}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
            <button
              onClick={signOut}
              className="p-2 rounded-full text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
              aria-label="Logout"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Overlay for mobile with improved transition */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-30 md:hidden backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setIsOpen(false)}
        ></div>
      )}
    </>
  );
};

export default Navbar;