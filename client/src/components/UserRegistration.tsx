import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, UserPlus, Heart, Shield } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { User, CreateUserInput, UserRole } from '../../../server/src/schema';

interface UserRegistrationProps {
  onComplete: (user: User) => void;
  onCancel: () => void;
}

export function UserRegistration({ onComplete, onCancel }: UserRegistrationProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole | ''>('');
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState<CreateUserInput>({
    email: '',
    first_name: '',
    last_name: '',
    phone: '',
    role: 'donor',
    street_address: '',
    city: '',
    state: '',
    zip_code: '',
    license_number: null,
    medical_needs: null,
    insurance_status: null
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;

    setIsLoading(true);
    try {
      const userData = {
        ...formData,
        role: selectedRole,
        license_number: selectedRole === 'pharmacist' ? formData.license_number : null,
        medical_needs: selectedRole === 'recipient' ? formData.medical_needs : null,
        insurance_status: selectedRole === 'recipient' ? formData.insurance_status : null
      };

      const user = await trpc.createUser.mutate(userData);
      onComplete(user);
    } catch (error) {
      console.error('Failed to create user:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Role selection screen
  if (!selectedRole) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <Button variant="ghost" onClick={onCancel} className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Join MedBridge 🚀</h1>
          <p className="text-gray-600">Choose your role to get started</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <Card 
            className="cursor-pointer hover:shadow-lg transition-all border-2 hover:border-green-300"
            onClick={() => setSelectedRole('donor')}
          >
            <CardHeader className="text-center pb-4">
              <Heart className="h-16 w-16 text-red-500 mx-auto mb-4" />
              <CardTitle className="text-green-700 text-xl">Donor 🤝</CardTitle>
              <Badge className="mx-auto bg-green-100 text-green-800">Share & Help</Badge>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-center">✅ List unused medications</li>
                <li className="flex items-center">✅ Upload photos & details</li>
                <li className="flex items-center">✅ Track donation status</li>
                <li className="flex items-center">✅ Connect with recipients</li>
                <li className="flex items-center">✅ Coordinate safe handoffs</li>
              </ul>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer hover:shadow-lg transition-all border-2 hover:border-blue-300"
            onClick={() => setSelectedRole('recipient')}
          >
            <CardHeader className="text-center pb-4">
              <UserPlus className="h-16 w-16 text-blue-500 mx-auto mb-4" />
              <CardTitle className="text-blue-700 text-xl">Recipient 🔍</CardTitle>
              <Badge className="mx-auto bg-blue-100 text-blue-800">Find & Request</Badge>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-center">✅ Search local medications</li>
                <li className="flex items-center">✅ Request needed medications</li>
                <li className="flex items-center">✅ Secure messaging</li>
                <li className="flex items-center">✅ Track request status</li>
                <li className="flex items-center">✅ Safe pickup coordination</li>
              </ul>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer hover:shadow-lg transition-all border-2 hover:border-purple-300"
            onClick={() => setSelectedRole('pharmacist')}
          >
            <CardHeader className="text-center pb-4">
              <Shield className="h-16 w-16 text-purple-500 mx-auto mb-4" />
              <CardTitle className="text-purple-700 text-xl">Pharmacist 👩‍⚕️</CardTitle>
              <Badge className="mx-auto bg-purple-100 text-purple-800">Verify & Validate</Badge>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-center">✅ Verify medication listings</li>
                <li className="flex items-center">✅ Check expiry dates</li>
                <li className="flex items-center">✅ Validate NDC codes</li>
                <li className="flex items-center">✅ Assess packaging integrity</li>
                <li className="flex items-center">✅ Provide safety feedback</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Registration form
  return (
    <div className="max-w-2xl mx-auto">
      <div className="text-center mb-6">
        <Button variant="ghost" onClick={() => setSelectedRole('')} className="mb-4">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Choose Different Role
        </Button>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Register as {selectedRole === 'donor' ? 'Donor 🤝' : 
                        selectedRole === 'recipient' ? 'Recipient 🔍' : 'Pharmacist 👩‍⚕️'}
        </h1>
        <p className="text-gray-600">Fill out your information to get started</p>
      </div>

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Information */}
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">👤 Basic Information</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="first_name">First Name</Label>
                  <Input
                    id="first_name"
                    value={formData.first_name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData(prev => ({ ...prev, first_name: e.target.value }))
                    }
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="last_name">Last Name</Label>
                  <Input
                    id="last_name"
                    value={formData.last_name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData(prev => ({ ...prev, last_name: e.target.value }))
                    }
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData(prev => ({ ...prev, email: e.target.value }))
                    }
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData(prev => ({ ...prev, phone: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>
            </div>

            {/* Address Information */}
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">🏠 Address Information</h3>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="street_address">Street Address</Label>
                  <Input
                    id="street_address"
                    value={formData.street_address}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData(prev => ({ ...prev, street_address: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="city">City</Label>
                    <Input
                      id="city"
                      value={formData.city}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setFormData(prev => ({ ...prev, city: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="state">State</Label>
                    <Input
                      id="state"
                      value={formData.state}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setFormData(prev => ({ ...prev, state: e.target.value.toUpperCase() }))
                      }
                      maxLength={2}
                      placeholder="CA"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="zip_code">ZIP Code</Label>
                    <Input
                      id="zip_code"
                      value={formData.zip_code}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setFormData(prev => ({ ...prev, zip_code: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Role-specific fields */}
            {selectedRole === 'pharmacist' && (
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">👩‍⚕️ Pharmacist Information</h3>
                <div>
                  <Label htmlFor="license_number">License Number</Label>
                  <Input
                    id="license_number"
                    value={formData.license_number || ''}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData(prev => ({ ...prev, license_number: e.target.value || null }))
                    }
                    placeholder="Enter your pharmacy license number"
                    required
                  />
                </div>
              </div>
            )}

            {selectedRole === 'recipient' && (
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">🔍 Recipient Information</h3>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="medical_needs">Medical Needs (Optional)</Label>
                    <Textarea
                      id="medical_needs"
                      value={formData.medical_needs || ''}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                        setFormData(prev => ({ ...prev, medical_needs: e.target.value || null }))
                      }
                      placeholder="Describe your medical conditions or needs"
                      rows={3}
                    />
                  </div>
                  <div>
                    <Label htmlFor="insurance_status">Insurance Status (Optional)</Label>
                    <Select
                      onValueChange={(value: string) =>
                        setFormData(prev => ({ ...prev, insurance_status: value || null }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select insurance status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="insured">Insured</SelectItem>
                        <SelectItem value="uninsured">Uninsured</SelectItem>
                        <SelectItem value="underinsured">Underinsured</SelectItem>
                        <SelectItem value="prefer_not_to_say">Prefer not to say</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {/* Legal Disclaimer */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <h4 className="font-semibold text-yellow-800 mb-2">⚠️ Important Legal Information</h4>
              <ul className="text-sm text-yellow-700 space-y-1">
                <li>• All medication transfers must comply with local and federal laws</li>
                <li>• Medications will be verified by licensed pharmacists</li>
                <li>• You are responsible for ensuring medication safety</li>
                <li>• MedBridge does not provide medical advice</li>
                <li>• Always consult your healthcare provider before using any medication</li>
              </ul>
            </div>

            {/* Submit */}
            <div className="flex gap-4">
              <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading} className="flex-1">
                {isLoading ? '⏳ Creating Account...' : '🚀 Create Account'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}