import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { UserPlus, Heart, Shield, Pill, MapPin, Clock } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { User, MedicationListing } from '../../server/src/schema';

// Import components
import { UserRegistration } from '@/components/UserRegistration';
import { DonorDashboard } from '@/components/DonorDashboard';
import { RecipientDashboard } from '@/components/RecipientDashboard';
import { PharmacistDashboard } from '@/components/PharmacistDashboard';
import { MedicationSearch } from '@/components/MedicationSearch';

function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showRegistration, setShowRegistration] = useState(false);
  const [medications, setMedications] = useState<MedicationListing[]>([]);

  // Load initial data
  const loadMedications = useCallback(async () => {
    try {
      const result = await trpc.getMedicationListings.query();
      setMedications(result);
    } catch (error) {
      console.error('Failed to load medications:', error);
    }
  }, []);

  useEffect(() => {
    loadMedications();
  }, [loadMedications]);

  const handleUserLogin = async (userId: number) => {
    setIsLoading(true);
    try {
      const user = await trpc.getUser.query({ userId });
      if (user) {
        setCurrentUser(user);
      } else {
        console.error('User not found');
      }
    } catch (error) {
      console.error('Failed to load user:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUserRegistration = (user: User) => {
    setCurrentUser(user);
    setShowRegistration(false);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setShowRegistration(false);
  };

  // Welcome screen for non-logged-in users
  if (!currentUser && !showRegistration) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-green-50">
        <div className="container mx-auto px-4 py-8">
          {/* Header */}
          <header className="text-center mb-12">
            <div className="flex items-center justify-center mb-4">
              <Pill className="h-12 w-12 text-blue-600 mr-3" />
              <h1 className="text-4xl font-bold text-gray-900">MedBridge 💊</h1>
            </div>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Connecting communities through safe medication sharing. 
              Help others while reducing waste. 🌱
            </p>
          </header>

          {/* Action Cards */}
          <div className="grid md:grid-cols-3 gap-8 mb-12 max-w-4xl mx-auto">
            <Card className="text-center hover:shadow-lg transition-shadow cursor-pointer border-2 hover:border-blue-200">
              <CardHeader>
                <Heart className="h-12 w-12 text-red-500 mx-auto mb-2" />
                <CardTitle className="text-green-700">Become a Donor 🤝</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600 mb-4">
                  Share your unused medications with those in need
                </p>
                <Button 
                  onClick={() => setShowRegistration(true)} 
                  className="w-full bg-green-600 hover:bg-green-700"
                >
                  <UserPlus className="h-4 w-4 mr-2" />
                  Register as Donor
                </Button>
              </CardContent>
            </Card>

            <Card className="text-center hover:shadow-lg transition-shadow cursor-pointer border-2 hover:border-green-200">
              <CardHeader>
                <MapPin className="h-12 w-12 text-blue-500 mx-auto mb-2" />
                <CardTitle className="text-blue-700">Find Medications 🔍</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600 mb-4">
                  Search for medications you need in your area
                </p>
                <Button 
                  onClick={() => setShowRegistration(true)} 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  <UserPlus className="h-4 w-4 mr-2" />
                  Register as Recipient
                </Button>
              </CardContent>
            </Card>

            <Card className="text-center hover:shadow-lg transition-shadow cursor-pointer border-2 hover:border-purple-200">
              <CardHeader>
                <Shield className="h-12 w-12 text-purple-500 mx-auto mb-2" />
                <CardTitle className="text-purple-700">Volunteer Pharmacist 👩‍⚕️</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600 mb-4">
                  Help verify medication safety and authenticity
                </p>
                <Button 
                  onClick={() => setShowRegistration(true)} 
                  className="w-full bg-purple-600 hover:bg-purple-700"
                >
                  <UserPlus className="h-4 w-4 mr-2" />
                  Register as Pharmacist
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Quick Login Demo */}
          <Card className="max-w-md mx-auto">
            <CardHeader>
              <CardTitle className="text-center">Demo Login 🚀</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button 
                onClick={() => handleUserLogin(1)} 
                disabled={isLoading}
                className="w-full bg-green-500 hover:bg-green-600"
              >
                {isLoading ? '⏳ Loading...' : '👤 Login as Demo Donor'}
              </Button>
              <Button 
                onClick={() => handleUserLogin(2)} 
                disabled={isLoading}
                className="w-full bg-blue-500 hover:bg-blue-600"
              >
                {isLoading ? '⏳ Loading...' : '🔍 Login as Demo Recipient'}
              </Button>
              <Button 
                onClick={() => handleUserLogin(3)} 
                disabled={isLoading}
                className="w-full bg-purple-500 hover:bg-purple-600"
              >
                {isLoading ? '⏳ Loading...' : '👩‍⚕️ Login as Demo Pharmacist'}
              </Button>
            </CardContent>
          </Card>

          {/* Available Medications Preview */}
          {medications.length > 0 && (
            <div className="mt-12">
              <h2 className="text-2xl font-bold text-center mb-6 text-gray-800">
                🌟 Recently Available Medications
              </h2>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-6xl mx-auto">
                {medications.slice(0, 6).map((med) => (
                  <Card key={med.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-4">
                      <h3 className="font-semibold text-gray-900 mb-2">{med.medication_name}</h3>
                      <div className="flex items-center justify-between text-sm text-gray-600">
                        <Badge variant={med.status === 'available' ? 'default' : 'secondary'}>
                          {med.status === 'available' ? '✅ Available' : 
                           med.status === 'pending_verification' ? '⏳ Pending' : med.status}
                        </Badge>
                        <span className="flex items-center">
                          <Clock className="h-3 w-3 mr-1" />
                          Expires {med.expiry_date.toLocaleDateString()}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Safety Disclaimer */}
          <Card className="mt-12 max-w-4xl mx-auto bg-yellow-50 border-yellow-200">
            <CardContent className="p-6 text-center">
              <h3 className="text-lg font-semibold text-yellow-800 mb-2">
                ⚠️ Important Safety Information
              </h3>
              <p className="text-yellow-700">
                All medications are verified by licensed pharmacists. Always consult with your healthcare provider 
                before using any medication. MedBridge facilitates safe medication sharing but does not provide 
                medical advice.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Registration screen
  if (!currentUser && showRegistration) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-green-50 p-4">
        <UserRegistration 
          onComplete={handleUserRegistration}
          onCancel={() => setShowRegistration(false)}
        />
      </div>
    );
  }

  // Main app for logged-in users
  if (!currentUser) {
    return null; // This shouldn't happen given the conditional logic above
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Pill className="h-8 w-8 text-blue-600" />
            <h1 className="text-2xl font-bold text-gray-900">MedBridge 💊</h1>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-right">
              <p className="font-medium text-gray-900">
                {currentUser.first_name} {currentUser.last_name}
              </p>
              <Badge variant="outline" className="text-xs">
                {currentUser.role === 'donor' ? '🤝 Donor' :
                 currentUser.role === 'recipient' ? '🔍 Recipient' : '👩‍⚕️ Pharmacist'}
              </Badge>
            </div>
            <Button variant="outline" onClick={handleLogout}>
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6">
        <Tabs defaultValue="dashboard" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="dashboard">🏠 Dashboard</TabsTrigger>
            <TabsTrigger value="search">🔍 Search</TabsTrigger>
            <TabsTrigger value="messages">💬 Messages</TabsTrigger>
            <TabsTrigger value="profile">👤 Profile</TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="mt-6">
            {currentUser.role === 'donor' && (
              <DonorDashboard userId={currentUser.id} onDataChange={loadMedications} />
            )}
            {currentUser.role === 'recipient' && (
              <RecipientDashboard userId={currentUser.id} />
            )}
            {currentUser.role === 'pharmacist' && (
              <PharmacistDashboard userId={currentUser.id} />
            )}
          </TabsContent>

          <TabsContent value="search" className="mt-6">
            <MedicationSearch 
              currentUser={currentUser} 
              medications={medications}
            />
          </TabsContent>

          <TabsContent value="messages" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>💬 Messages</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600 text-center py-8">
                  Messages functionality coming soon...
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="profile" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>👤 Profile Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Name</label>
                    <p className="text-gray-900">{currentUser.first_name} {currentUser.last_name}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Email</label>
                    <p className="text-gray-900">{currentUser.email}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Phone</label>
                    <p className="text-gray-900">{currentUser.phone}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Role</label>
                    <p className="text-gray-900 capitalize">{currentUser.role}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Address</label>
                    <p className="text-gray-900">
                      {currentUser.street_address}, {currentUser.city}, {currentUser.state} {currentUser.zip_code}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Verification Status</label>
                    <Badge variant={currentUser.is_verified ? 'default' : 'secondary'}>
                      {currentUser.is_verified ? '✅ Verified' : '⏳ Pending Verification'}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

export default App;