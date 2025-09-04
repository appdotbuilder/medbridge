import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Search, Package, Clock, CheckCircle, MessageSquare, MapPin, Heart } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { MedicationRequest, MedicationListing, CreateMedicationRequestInput } from '../../../server/src/schema';

interface RecipientDashboardProps {
  userId: number;
}

export function RecipientDashboard({ userId }: RecipientDashboardProps) {
  const [myRequests, setMyRequests] = useState<MedicationRequest[]>([]);
  const [nearbyMedications, setNearbyMedications] = useState<MedicationListing[]>([]);
  const [selectedListing, setSelectedListing] = useState<MedicationListing | null>(null);
  const [showRequestDialog, setShowRequestDialog] = useState(false);
  const [requestMessage, setRequestMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [requestsResult, medicationsResult] = await Promise.all([
        trpc.getMedicationRequests.query({ userId }),
        // Stub coordinates for demo - in real app, would get user's location
        trpc.searchMedications.query({
          user_latitude: 37.7749,
          user_longitude: -122.4194,
          radius_miles: 25
        })
      ]);
      setMyRequests(requestsResult);
      setNearbyMedications(medicationsResult);
    } catch (error) {
      console.error('Failed to load recipient data:', error);
    }
  }, [userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRequestMedication = async (listing: MedicationListing) => {
    setSelectedListing(listing);
    setShowRequestDialog(true);
  };

  const handleSubmitRequest = async () => {
    if (!selectedListing) return;
    
    setIsLoading(true);
    try {
      const requestData: CreateMedicationRequestInput = {
        recipient_id: userId,
        listing_id: selectedListing.id,
        message: requestMessage || null
      };
      
      await trpc.createMedicationRequest.mutate(requestData);
      setShowRequestDialog(false);
      setRequestMessage('');
      setSelectedListing(null);
      await loadData();
    } catch (error) {
      console.error('Failed to create request:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'accepted':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      case 'completed':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'accepted':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'rejected':
        return <CheckCircle className="h-4 w-4 text-red-500" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-gray-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">🔍 Recipient Dashboard</h2>
        <p className="text-gray-600">Find medications you need and track your requests</p>
      </div>

      {/* Statistics */}
      <div className="grid md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">{nearbyMedications.length}</div>
            <div className="text-sm text-gray-600">Available Nearby</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-gray-900">{myRequests.length}</div>
            <div className="text-sm text-gray-600">Total Requests</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-yellow-600">
              {myRequests.filter(r => r.status === 'pending').length}
            </div>
            <div className="text-sm text-gray-600">Pending</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">
              {myRequests.filter(r => r.status === 'completed').length}
            </div>
            <div className="text-sm text-gray-600">Completed</div>
          </CardContent>
        </Card>
      </div>

      {/* Available Medications Nearby */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <MapPin className="h-5 w-5 mr-2" />
            Available Medications Near You (25 miles)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {nearbyMedications.length === 0 ? (
            <div className="text-center py-8">
              <Search className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-2">No medications available nearby</p>
              <p className="text-gray-400 text-sm">Check back later or try expanding your search area</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {nearbyMedications
                .filter(med => med.status === 'available')
                .map((medication) => (
                <div key={medication.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold text-gray-900">{medication.medication_name}</h3>
                    <Badge className="bg-green-100 text-green-800">✅ Available</Badge>
                  </div>
                  
                  <div className="space-y-1 text-sm text-gray-600 mb-3">
                    <div className="flex justify-between">
                      <span>Quantity:</span>
                      <span className="font-medium">{medication.quantity}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Condition:</span>
                      <span className="font-medium capitalize">{medication.condition}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Expires:</span>
                      <span className="font-medium">{medication.expiry_date.toLocaleDateString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>NDC Code:</span>
                      <span className="font-medium">{medication.ndc_code}</span>
                    </div>
                  </div>

                  {medication.description && (
                    <p className="text-gray-600 text-sm mb-3 p-2 bg-gray-50 rounded">
                      {medication.description}
                    </p>
                  )}

                  <div className="flex justify-between items-center">
                    <div className="flex items-center text-xs text-gray-500">
                      <MapPin className="h-3 w-3 mr-1" />
                      ~2.3 miles away {/* Stub distance */}
                    </div>
                    <Button 
                      size="sm"
                      onClick={() => handleRequestMedication(medication)}
                      className="bg-blue-600 hover:bg-blue-700"
                    >
                      <Heart className="h-4 w-4 mr-1" />
                      Request
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* My Requests */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Package className="h-5 w-5 mr-2" />
            My Medication Requests
          </CardTitle>
        </CardHeader>
        <CardContent>
          {myRequests.length === 0 ? (
            <div className="text-center py-8">
              <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-2">No requests yet</p>
              <p className="text-gray-400 text-sm">Request medications from available listings above</p>
            </div>
          ) : (
            <div className="space-y-4">
              {myRequests.map((request) => (
                <div key={request.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center space-x-2">
                      <h3 className="font-semibold text-gray-900">Request #{request.id}</h3>
                      {getStatusIcon(request.status)}
                      <Badge className={getStatusColor(request.status)}>
                        {request.status}
                      </Badge>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-500">Listing #{request.listing_id}</p>
                      <p className="text-xs text-gray-400">{request.created_at.toLocaleDateString()}</p>
                    </div>
                  </div>

                  {request.message && (
                    <div className="mb-2 p-2 bg-blue-50 border border-blue-200 rounded text-sm">
                      <span className="font-medium text-blue-800">Your Message:</span>
                      <p className="text-blue-700">{request.message}</p>
                    </div>
                  )}

                  {request.pickup_location && request.pickup_time && (
                    <div className="mb-2 p-2 bg-green-50 border border-green-200 rounded text-sm">
                      <span className="font-medium text-green-800">Pickup Details:</span>
                      <p className="text-green-700">
                        📍 {request.pickup_location}<br />
                        🕐 {request.pickup_time.toLocaleString()}
                      </p>
                    </div>
                  )}

                  <div className="flex justify-end space-x-2">
                    {request.status === 'accepted' && (
                      <Button size="sm" variant="outline">
                        <MessageSquare className="h-4 w-4 mr-1" />
                        Message Donor
                      </Button>
                    )}
                    <Button size="sm" variant="outline">
                      View Details
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Request Dialog */}
      <Dialog open={showRequestDialog} onOpenChange={setShowRequestDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>💊 Request Medication</DialogTitle>
          </DialogHeader>
          {selectedListing && (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-semibold text-blue-800 mb-2">{selectedListing.medication_name}</h4>
                <div className="text-sm text-blue-700 space-y-1">
                  <p>Quantity: {selectedListing.quantity}</p>
                  <p>Condition: {selectedListing.condition}</p>
                  <p>Expires: {selectedListing.expiry_date.toLocaleDateString()}</p>
                  <p>NDC: {selectedListing.ndc_code}</p>
                </div>
              </div>

              <div>
                <Label htmlFor="request_message">Message to Donor (Optional)</Label>
                <Textarea
                  id="request_message"
                  value={requestMessage}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setRequestMessage(e.target.value)
                  }
                  placeholder="Introduce yourself and explain why you need this medication..."
                  rows={3}
                />
              </div>

              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <h4 className="font-semibold text-yellow-800 text-sm mb-2">📋 Next Steps</h4>
                <ul className="text-xs text-yellow-700 space-y-1">
                  <li>• The donor will review your request</li>
                  <li>• If approved, you can coordinate pickup details</li>
                  <li>• You'll receive notifications about status updates</li>
                  <li>• Always verify medication details before pickup</li>
                </ul>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setShowRequestDialog(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmitRequest}
                  disabled={isLoading}
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                >
                  {isLoading ? '⏳ Requesting...' : '💝 Send Request'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}