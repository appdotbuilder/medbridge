import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, Package, Clock, CheckCircle, XCircle, Camera, Eye } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { MedicationListing, CreateMedicationListingInput, MedicationRequest } from '../../../server/src/schema';

interface DonorDashboardProps {
  userId: number;
  onDataChange?: () => void;
}

export function DonorDashboard({ userId, onDataChange }: DonorDashboardProps) {
  const [myListings, setMyListings] = useState<MedicationListing[]>([]);
  const [requests, setRequests] = useState<MedicationRequest[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  
  const [formData, setFormData] = useState<CreateMedicationListingInput>({
    donor_id: userId,
    medication_name: '',
    ndc_code: '',
    quantity: 0,
    condition: 'good',
    expiry_date: new Date(),
    description: null,
    photo_urls: []
  });

  const loadData = useCallback(async () => {
    try {
      const [listingsResult, requestsResult] = await Promise.all([
        trpc.getUserListings.query({ userId }),
        trpc.getMedicationRequests.query({ userId })
      ]);
      setMyListings(listingsResult);
      setRequests(requestsResult);
    } catch (error) {
      console.error('Failed to load donor data:', error);
    }
  }, [userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      await trpc.createMedicationListing.mutate(formData);
      
      // Reset form
      setFormData({
        donor_id: userId,
        medication_name: '',
        ndc_code: '',
        quantity: 0,
        condition: 'good',
        expiry_date: new Date(),
        description: null,
        photo_urls: []
      });
      
      setShowAddDialog(false);
      await loadData();
      onDataChange?.();
    } catch (error) {
      console.error('Failed to create listing:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending_verification':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'available':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'reserved':
        return <Package className="h-4 w-4 text-blue-500" />;
      case 'transferred':
        return <CheckCircle className="h-4 w-4 text-gray-500" />;
      case 'rejected':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending_verification':
        return 'bg-yellow-100 text-yellow-800';
      case 'available':
        return 'bg-green-100 text-green-800';
      case 'reserved':
        return 'bg-blue-100 text-blue-800';
      case 'transferred':
        return 'bg-gray-100 text-gray-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">🤝 Donor Dashboard</h2>
          <p className="text-gray-600">Manage your medication listings and help others</p>
        </div>
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogTrigger asChild>
            <Button className="bg-green-600 hover:bg-green-700">
              <Plus className="h-4 w-4 mr-2" />
              Add Medication
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-screen overflow-y-auto">
            <DialogHeader>
              <DialogTitle>💊 Add New Medication Listing</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="medication_name">Medication Name</Label>
                  <Input
                    id="medication_name"
                    value={formData.medication_name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData(prev => ({ ...prev, medication_name: e.target.value }))
                    }
                    placeholder="e.g., Lisinopril, Metformin"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="ndc_code">NDC Code</Label>
                  <Input
                    id="ndc_code"
                    value={formData.ndc_code}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData(prev => ({ ...prev, ndc_code: e.target.value }))
                    }
                    placeholder="e.g., 12345-678-90"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="quantity">Quantity</Label>
                  <Input
                    id="quantity"
                    type="number"
                    value={formData.quantity}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData(prev => ({ ...prev, quantity: parseInt(e.target.value) || 0 }))
                    }
                    min="1"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="condition">Condition</Label>
                  <Select
                    value={formData.condition || 'good'}
                    onValueChange={(value: 'excellent' | 'good' | 'fair') =>
                      setFormData(prev => ({ ...prev, condition: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="excellent">✨ Excellent - Unopened package</SelectItem>
                      <SelectItem value="good">✅ Good - Opened but well-maintained</SelectItem>
                      <SelectItem value="fair">⚠️ Fair - Some wear on packaging</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2">
                  <Label htmlFor="expiry_date">Expiry Date</Label>
                  <Input
                    id="expiry_date"
                    type="date"
                    value={formData.expiry_date.toISOString().split('T')[0]}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData(prev => ({ ...prev, expiry_date: new Date(e.target.value) }))
                    }
                    required
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="description">Description (Optional)</Label>
                <Textarea
                  id="description"
                  value={formData.description || ''}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setFormData(prev => ({ ...prev, description: e.target.value || null }))
                  }
                  placeholder="Additional details about the medication, storage conditions, etc."
                  rows={3}
                />
              </div>

              <div>
                <Label>📷 Photos (Optional)</Label>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                  <Camera className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-500">Photo upload functionality coming soon...</p>
                  <p className="text-xs text-gray-400 mt-2">
                    Photos help pharmacists verify your medication
                  </p>
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-semibold text-blue-800 mb-2">📋 Next Steps</h4>
                <ul className="text-sm text-blue-700 space-y-1">
                  <li>• Your listing will be sent to pharmacists for verification</li>
                  <li>• This usually takes 1-2 business days</li>
                  <li>• You'll be notified when it's approved and available</li>
                  <li>• Recipients can then request your medication</li>
                </ul>
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddDialog(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading} className="flex-1">
                  {isLoading ? '⏳ Adding...' : '✨ Add Listing'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Statistics */}
      <div className="grid md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-gray-900">{myListings.length}</div>
            <div className="text-sm text-gray-600">Total Listings</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">
              {myListings.filter(l => l.status === 'available').length}
            </div>
            <div className="text-sm text-gray-600">Available</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">
              {myListings.filter(l => l.status === 'reserved').length}
            </div>
            <div className="text-sm text-gray-600">Reserved</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-gray-600">
              {myListings.filter(l => l.status === 'transferred').length}
            </div>
            <div className="text-sm text-gray-600">Completed</div>
          </CardContent>
        </Card>
      </div>

      {/* My Listings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Package className="h-5 w-5 mr-2" />
            My Medication Listings
          </CardTitle>
        </CardHeader>
        <CardContent>
          {myListings.length === 0 ? (
            <div className="text-center py-8">
              <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-2">No listings yet</p>
              <p className="text-gray-400 text-sm">Add your first medication to help someone in need!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {myListings.map((listing) => (
                <div key={listing.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-2">
                        <h3 className="font-semibold text-gray-900">{listing.medication_name}</h3>
                        {getStatusIcon(listing.status)}
                        <Badge className={getStatusColor(listing.status)}>
                          {listing.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <div className="grid md:grid-cols-3 gap-4 text-sm text-gray-600">
                        <div>
                          <span className="font-medium">NDC:</span> {listing.ndc_code}
                        </div>
                        <div>
                          <span className="font-medium">Quantity:</span> {listing.quantity}
                        </div>
                        <div>
                          <span className="font-medium">Condition:</span> 
                          <span className="capitalize ml-1">{listing.condition}</span>
                        </div>
                        <div>
                          <span className="font-medium">Expires:</span> {listing.expiry_date.toLocaleDateString()}
                        </div>
                        <div>
                          <span className="font-medium">Created:</span> {listing.created_at.toLocaleDateString()}
                        </div>
                        {listing.verified_at && (
                          <div>
                            <span className="font-medium">Verified:</span> {listing.verified_at.toLocaleDateString()}
                          </div>
                        )}
                      </div>
                      {listing.description && (
                        <p className="text-gray-600 mt-2 text-sm">{listing.description}</p>
                      )}
                      {listing.verification_notes && (
                        <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded text-sm">
                          <span className="font-medium text-blue-800">Pharmacist Notes:</span>
                          <p className="text-blue-700">{listing.verification_notes}</p>
                        </div>
                      )}
                    </div>
                    <Button variant="outline" size="sm">
                      <Eye className="h-4 w-4 mr-1" />
                      View
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Requests */}
      <Card>
        <CardHeader>
          <CardTitle>📬 Recent Requests</CardTitle>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p className="text-gray-500 text-center py-4">No requests yet</p>
          ) : (
            <div className="space-y-2">
              {requests.slice(0, 5).map((request) => (
                <div key={request.id} className="flex items-center justify-between p-2 hover:bg-gray-50 rounded">
                  <div>
                    <p className="font-medium">Request #{request.id}</p>
                    <p className="text-sm text-gray-600">
                      Status: <Badge variant="outline">{request.status}</Badge>
                    </p>
                  </div>
                  <p className="text-xs text-gray-400">
                    {request.created_at.toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}