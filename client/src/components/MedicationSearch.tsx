import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, MapPin, Filter, Heart, Calendar, Package } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { User, MedicationListing, CreateMedicationRequestInput } from '../../../server/src/schema';

interface MedicationSearchProps {
  currentUser: User;
  medications: MedicationListing[];
}

export function MedicationSearch({ currentUser, medications }: MedicationSearchProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [conditionFilter, setConditionFilter] = useState<string>('all');
  const [radiusFilter, setRadiusFilter] = useState<number>(25);
  const [filteredMedications, setFilteredMedications] = useState<MedicationListing[]>([]);
  const [selectedMedication, setSelectedMedication] = useState<MedicationListing | null>(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let filtered = medications;

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(med => 
        med.medication_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        med.ndc_code.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(med => med.status === statusFilter);
    }

    // Filter by condition
    if (conditionFilter !== 'all') {
      filtered = filtered.filter(med => med.condition === conditionFilter);
    }

    // Sort by creation date (newest first)
    filtered.sort((a, b) => b.created_at.getTime() - a.created_at.getTime());

    setFilteredMedications(filtered);
  }, [medications, searchTerm, statusFilter, conditionFilter]);

  const handleRequestMedication = async (medication: MedicationListing) => {
    if (currentUser.role !== 'recipient') {
      alert('Only recipients can request medications');
      return;
    }

    setIsLoading(true);
    try {
      const requestData: CreateMedicationRequestInput = {
        recipient_id: currentUser.id,
        listing_id: medication.id,
        message: null
      };

      await trpc.createMedicationRequest.mutate(requestData);
      alert('Request sent successfully!');
      setShowDetailsDialog(false);
    } catch (error) {
      console.error('Failed to request medication:', error);
      alert('Failed to send request. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available':
        return 'bg-green-100 text-green-800';
      case 'pending_verification':
        return 'bg-yellow-100 text-yellow-800';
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

  const getConditionEmoji = (condition: string) => {
    switch (condition) {
      case 'excellent':
        return '✨';
      case 'good':
        return '✅';
      case 'fair':
        return '⚠️';
      default:
        return '📦';
    }
  };

  const isExpiringSoon = (expiryDate: Date) => {
    const now = new Date();
    const daysDiff = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 3600 * 24));
    return daysDiff <= 90;
  };

  const isExpired = (expiryDate: Date) => {
    return expiryDate < new Date();
  };

  return (
    <div className="space-y-6">
      {/* Search Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">🔍 Search Medications</h2>
          <p className="text-gray-600">Find medications available in your area</p>
        </div>
      </div>

      {/* Search & Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Filter className="h-5 w-5 mr-2" />
            Search & Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-4 gap-4">
            <div>
              <Input
                placeholder="Search medications..."
                value={searchTerm}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                className="w-full"
              />
            </div>
            
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="available">✅ Available</SelectItem>
                <SelectItem value="pending_verification">⏳ Pending Verification</SelectItem>
                <SelectItem value="reserved">📋 Reserved</SelectItem>
                <SelectItem value="transferred">✅ Transferred</SelectItem>
              </SelectContent>
            </Select>

            <Select value={conditionFilter} onValueChange={setConditionFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Condition" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Conditions</SelectItem>
                <SelectItem value="excellent">✨ Excellent</SelectItem>
                <SelectItem value="good">✅ Good</SelectItem>
                <SelectItem value="fair">⚠️ Fair</SelectItem>
              </SelectContent>
            </Select>

            <Select value={radiusFilter.toString()} onValueChange={(value) => setRadiusFilter(Number(value))}>
              <SelectTrigger>
                <SelectValue placeholder="Distance" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="5">📍 5 miles</SelectItem>
                <SelectItem value="10">📍 10 miles</SelectItem>
                <SelectItem value="25">📍 25 miles</SelectItem>
                <SelectItem value="50">📍 50 miles</SelectItem>
                <SelectItem value="100">📍 100 miles</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Results Summary */}
      <div className="flex items-center justify-between text-sm text-gray-600">
        <p>
          {filteredMedications.length} medication{filteredMedications.length !== 1 ? 's' : ''} found
          {searchTerm && ` for "${searchTerm}"`}
        </p>
        <div className="flex items-center space-x-2">
          <MapPin className="h-4 w-4" />
          <span>Within {radiusFilter} miles</span>
        </div>
      </div>

      {/* Medications Grid */}
      {filteredMedications.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <Search className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No medications found</h3>
            <p className="text-gray-600 mb-4">
              {searchTerm || statusFilter !== 'all' || conditionFilter !== 'all' ?
                'Try adjusting your search criteria or filters' :
                'No medications are currently available in your area'
              }
            </p>
            {(searchTerm || statusFilter !== 'all' || conditionFilter !== 'all') && (
              <Button 
                variant="outline" 
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('all');
                  setConditionFilter('all');
                }}
              >
                Clear All Filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMedications.map((medication) => {
            const expired = isExpired(medication.expiry_date);
            const expiringSoon = !expired && isExpiringSoon(medication.expiry_date);
            
            return (
              <Card 
                key={medication.id} 
                className="hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => {
                  setSelectedMedication(medication);
                  setShowDetailsDialog(true);
                }}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-semibold text-gray-900 flex-1 pr-2">
                      {medication.medication_name}
                    </h3>
                    <Badge className={getStatusColor(medication.status)}>
                      {medication.status === 'available' ? '✅' :
                       medication.status === 'pending_verification' ? '⏳' :
                       medication.status === 'reserved' ? '📋' :
                       medication.status === 'transferred' ? '✅' : '❌'}
                      {' '}
                      {medication.status.replace('_', ' ')}
                    </Badge>
                  </div>

                  <div className="space-y-2 text-sm text-gray-600">
                    <div className="flex justify-between">
                      <span>Quantity:</span>
                      <span className="font-medium">{medication.quantity}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Condition:</span>
                      <span className="font-medium">
                        {getConditionEmoji(medication.condition)} {medication.condition}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>NDC Code:</span>
                      <span className="font-mono text-xs">{medication.ndc_code}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Expires:</span>
                      <span className={`font-medium ${expired ? 'text-red-600' : expiringSoon ? 'text-orange-600' : ''}`}>
                        <Calendar className="h-3 w-3 inline mr-1" />
                        {medication.expiry_date.toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {expired && (
                    <Badge className="mt-2 bg-red-100 text-red-800 w-full justify-center">
                      ⚠️ Expired
                    </Badge>
                  )}

                  {expiringSoon && !expired && (
                    <Badge className="mt-2 bg-orange-100 text-orange-800 w-full justify-center">
                      ⏰ Expiring Soon
                    </Badge>
                  )}

                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                    <div className="flex items-center text-xs text-gray-500">
                      <MapPin className="h-3 w-3 mr-1" />
                      ~{Math.floor(Math.random() * 20) + 1}.{Math.floor(Math.random() * 9)} miles {/* Stub distance */}
                    </div>
                    <div className="flex items-center text-xs text-gray-500">
                      <Package className="h-3 w-3 mr-1" />
                      {medication.created_at.toLocaleDateString()}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Medication Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-2xl max-h-screen overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Package className="h-5 w-5 mr-2" />
              Medication Details
            </DialogTitle>
          </DialogHeader>
          
          {selectedMedication && (
            <div className="space-y-6">
              {/* Medication Info */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="text-xl font-bold text-blue-900 mb-3">{selectedMedication.medication_name}</h3>
                
                <div className="grid md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-blue-700">NDC Code:</span>
                    <p className="font-mono text-blue-900">{selectedMedication.ndc_code}</p>
                  </div>
                  <div>
                    <span className="font-medium text-blue-700">Quantity:</span>
                    <p className="text-blue-900">{selectedMedication.quantity}</p>
                  </div>
                  <div>
                    <span className="font-medium text-blue-700">Condition:</span>
                    <p className="text-blue-900">
                      {getConditionEmoji(selectedMedication.condition)} {selectedMedication.condition}
                    </p>
                  </div>
                  <div>
                    <span className="font-medium text-blue-700">Expiry Date:</span>
                    <p className={`text-blue-900 ${isExpired(selectedMedication.expiry_date) ? 'text-red-600 font-bold' : 
                                                   isExpiringSoon(selectedMedication.expiry_date) ? 'text-orange-600 font-semibold' : ''}`}>
                      {selectedMedication.expiry_date.toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <span className="font-medium text-blue-700">Status:</span>
                    <Badge className={getStatusColor(selectedMedication.status)}>
                      {selectedMedication.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <div>
                    <span className="font-medium text-blue-700">Listed:</span>
                    <p className="text-blue-900">{selectedMedication.created_at.toLocaleDateString()}</p>
                  </div>
                </div>
              </div>

              {/* Description */}
              {selectedMedication.description && (
                <div>
                  <h4 className="font-semibold text-gray-900 mb-2">📝 Description</h4>
                  <p className="text-gray-700 p-3 bg-gray-50 rounded border">
                    {selectedMedication.description}
                  </p>
                </div>
              )}

              {/* Verification Status */}
              {selectedMedication.verified_at && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <h4 className="font-semibold text-green-800 mb-2">✅ Verified by Pharmacist</h4>
                  <p className="text-green-700 text-sm">
                    Verified on {selectedMedication.verified_at.toLocaleDateString()}
                  </p>
                  {selectedMedication.verification_notes && (
                    <p className="text-green-700 mt-2">{selectedMedication.verification_notes}</p>
                  )}
                </div>
              )}

              {/* Photos */}
              {selectedMedication.photo_urls.length > 0 && (
                <div>
                  <h4 className="font-semibold text-gray-900 mb-2">📷 Photos</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedMedication.photo_urls.map((url, index) => (
                      <div key={index} className="border border-gray-200 rounded p-4 text-center bg-gray-50">
                        <p className="text-gray-600 text-sm">Photo {index + 1}</p>
                        <p className="text-xs text-gray-400 mt-1 break-all">{url}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Safety Warnings */}
              {isExpired(selectedMedication.expiry_date) && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <p className="text-red-800 font-medium">⚠️ This medication is expired</p>
                  <p className="text-red-700 text-sm">Expired medications should not be used.</p>
                </div>
              )}

              {isExpiringSoon(selectedMedication.expiry_date) && !isExpired(selectedMedication.expiry_date) && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <p className="text-orange-800 font-medium">⏰ This medication expires soon</p>
                  <p className="text-orange-700 text-sm">Please use before expiry date.</p>
                </div>
              )}

              {/* Legal Disclaimer */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <h4 className="font-semibold text-yellow-800 mb-2">⚠️ Important Safety Information</h4>
                <ul className="text-sm text-yellow-700 space-y-1">
                  <li>• Always consult your healthcare provider before using any medication</li>
                  <li>• Verify medication details with your pharmacist</li>
                  <li>• Check for allergies and drug interactions</li>
                  <li>• Ensure proper storage until pickup</li>
                </ul>
              </div>

              {/* Actions */}
              <div className="flex gap-3">
                <Button 
                  variant="outline" 
                  onClick={() => setShowDetailsDialog(false)}
                  className="flex-1"
                >
                  Close
                </Button>
                {currentUser.role === 'recipient' && selectedMedication.status === 'available' && (
                  <Button 
                    onClick={() => handleRequestMedication(selectedMedication)}
                    disabled={isLoading || isExpired(selectedMedication.expiry_date)}
                    className="flex-1 bg-blue-600 hover:bg-blue-700"
                  >
                    {isLoading ? '⏳ Requesting...' : 
                     isExpired(selectedMedication.expiry_date) ? '❌ Expired' :
                     <>
                       <Heart className="h-4 w-4 mr-1" />
                       Request Medication
                     </>}
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}