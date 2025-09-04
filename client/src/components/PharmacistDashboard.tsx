import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Shield, Clock, XCircle, AlertTriangle, Eye, Calendar } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { MedicationListing, VerifyMedicationInput } from '../../../server/src/schema';

interface PharmacistDashboardProps {
  userId: number;
}

export function PharmacistDashboard({ userId }: PharmacistDashboardProps) {
  const [pendingVerifications, setPendingVerifications] = useState<MedicationListing[]>([]);
  const [selectedListing, setSelectedListing] = useState<MedicationListing | null>(null);
  const [showVerificationDialog, setShowVerificationDialog] = useState(false);
  const [verificationData, setVerificationData] = useState({
    approved: true,
    notes: ''
  });
  const [isLoading, setIsLoading] = useState(false);

  const loadPendingVerifications = useCallback(async () => {
    try {
      const result = await trpc.getPendingVerifications.query();
      setPendingVerifications(result);
    } catch (error) {
      console.error('Failed to load pending verifications:', error);
    }
  }, []);

  useEffect(() => {
    loadPendingVerifications();
  }, [loadPendingVerifications]);

  const handleStartVerification = (listing: MedicationListing) => {
    setSelectedListing(listing);
    setVerificationData({ approved: true, notes: '' });
    setShowVerificationDialog(true);
  };

  const handleSubmitVerification = async () => {
    if (!selectedListing) return;

    setIsLoading(true);
    try {
      const verifyData: VerifyMedicationInput = {
        listing_id: selectedListing.id,
        pharmacist_id: userId,
        approved: verificationData.approved,
        notes: verificationData.notes || null
      };

      await trpc.verifyMedication.mutate(verifyData);
      setShowVerificationDialog(false);
      setSelectedListing(null);
      await loadPendingVerifications();
    } catch (error) {
      console.error('Failed to submit verification:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const isExpiringSoon = (expiryDate: Date) => {
    const now = new Date();
    const daysDiff = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 3600 * 24));
    return daysDiff <= 90; // Consider medications expiring within 90 days as "expiring soon"
  };

  const isExpired = (expiryDate: Date) => {
    return expiryDate < new Date();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">👩‍⚕️ Pharmacist Dashboard</h2>
        <p className="text-gray-600">Review and verify medication listings to ensure safety</p>
      </div>

      {/* Statistics */}
      <div className="grid md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-yellow-600">{pendingVerifications.length}</div>
            <div className="text-sm text-gray-600">Pending Reviews</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-red-600">
              {pendingVerifications.filter(l => isExpired(l.expiry_date)).length}
            </div>
            <div className="text-sm text-gray-600">Expired</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-orange-600">
              {pendingVerifications.filter(l => !isExpired(l.expiry_date) && isExpiringSoon(l.expiry_date)).length}
            </div>
            <div className="text-sm text-gray-600">Expiring Soon</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">
              {pendingVerifications.filter(l => !isExpired(l.expiry_date) && !isExpiringSoon(l.expiry_date)).length}
            </div>
            <div className="text-sm text-gray-600">Good Expiry</div>
          </CardContent>
        </Card>
      </div>

      {/* Verification Guidelines */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Shield className="h-5 w-5 mr-2 text-blue-600" />
            Verification Guidelines 📋
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold text-green-700 mb-2">✅ Approve When:</h4>
              <ul className="text-sm text-gray-700 space-y-1">
                <li>• Package is unopened and sealed</li>
                <li>• Expiry date is more than 3 months away</li>
                <li>• NDC code is valid and matches medication</li>
                <li>• No visible damage to packaging</li>
                <li>• Storage conditions appear appropriate</li>
                <li>• Photos clearly show all required information</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-red-700 mb-2">❌ Reject When:</h4>
              <ul className="text-sm text-gray-700 space-y-1">
                <li>• Medication is expired or expiring soon</li>
                <li>• Package is opened or damaged</li>
                <li>• NDC code is invalid or unclear</li>
                <li>• Controlled substances (unless authorized)</li>
                <li>• Photos are unclear or incomplete</li>
                <li>• Signs of improper storage</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pending Verifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Clock className="h-5 w-5 mr-2" />
            Pending Medication Verifications
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pendingVerifications.length === 0 ? (
            <div className="text-center py-8">
              <Shield className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-2">No pending verifications</p>
              <p className="text-gray-400 text-sm">Great job! All medications have been reviewed.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingVerifications.map((listing) => {
                const expired = isExpired(listing.expiry_date);
                const expiringSoon = !expired && isExpiringSoon(listing.expiry_date);
                
                return (
                  <div key={listing.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                          <h3 className="font-semibold text-gray-900">{listing.medication_name}</h3>
                          {expired && (
                            <Badge className="bg-red-100 text-red-800">
                              <XCircle className="h-3 w-3 mr-1" />
                              Expired
                            </Badge>
                          )}
                          {expiringSoon && (
                            <Badge className="bg-orange-100 text-orange-800">
                              <AlertTriangle className="h-3 w-3 mr-1" />
                              Expiring Soon
                            </Badge>
                          )}
                        </div>
                        
                        <div className="grid md:grid-cols-4 gap-4 text-sm text-gray-600 mb-3">
                          <div>
                            <span className="font-medium">NDC Code:</span>
                            <p className="font-mono">{listing.ndc_code}</p>
                          </div>
                          <div>
                            <span className="font-medium">Quantity:</span>
                            <p>{listing.quantity}</p>
                          </div>
                          <div>
                            <span className="font-medium">Condition:</span>
                            <p className="capitalize">{listing.condition}</p>
                          </div>
                          <div className="flex items-center">
                            <Calendar className="h-4 w-4 mr-1" />
                            <div>
                              <span className="font-medium">Expires:</span>
                              <p className={expired ? 'text-red-600 font-medium' : expiringSoon ? 'text-orange-600 font-medium' : ''}>
                                {listing.expiry_date.toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                        </div>

                        {listing.description && (
                          <div className="mb-3 p-2 bg-gray-50 rounded text-sm">
                            <span className="font-medium text-gray-700">Description:</span>
                            <p className="text-gray-600">{listing.description}</p>
                          </div>
                        )}

                        <div className="text-xs text-gray-500">
                          Submitted: {listing.created_at.toLocaleDateString()} • Donor ID: {listing.donor_id}
                        </div>
                      </div>

                      <div className="flex flex-col space-y-2 ml-4">
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleStartVerification(listing)}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          Review
                        </Button>
                        {listing.photo_urls.length > 0 && (
                          <Badge variant="outline" className="text-xs">
                            📷 {listing.photo_urls.length} photos
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Verification Dialog */}
      <Dialog open={showVerificationDialog} onOpenChange={setShowVerificationDialog}>
        <DialogContent className="max-w-2xl max-h-screen overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Shield className="h-5 w-5 mr-2" />
              Verify Medication Listing
            </DialogTitle>
          </DialogHeader>
          
          {selectedListing && (
            <div className="space-y-6">
              {/* Medication Details */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-semibold text-blue-800 mb-3">{selectedListing.medication_name}</h4>
                <div className="grid md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-blue-700">NDC Code:</span>
                    <p className="font-mono text-blue-900">{selectedListing.ndc_code}</p>
                  </div>
                  <div>
                    <span className="font-medium text-blue-700">Quantity:</span>
                    <p className="text-blue-900">{selectedListing.quantity}</p>
                  </div>
                  <div>
                    <span className="font-medium text-blue-700">Condition:</span>
                    <p className="text-blue-900 capitalize">{selectedListing.condition}</p>
                  </div>
                  <div>
                    <span className="font-medium text-blue-700">Expiry Date:</span>
                    <p className={`text-blue-900 ${isExpired(selectedListing.expiry_date) ? 'text-red-600 font-bold' : 
                                                   isExpiringSoon(selectedListing.expiry_date) ? 'text-orange-600 font-semibold' : ''}`}>
                      {selectedListing.expiry_date.toLocaleDateString()}
                    </p>
                  </div>
                </div>
                {selectedListing.description && (
                  <div className="mt-3">
                    <span className="font-medium text-blue-700">Description:</span>
                    <p className="text-blue-900">{selectedListing.description}</p>
                  </div>
                )}
              </div>

              {/* Photo Review */}
              {selectedListing.photo_urls.length > 0 ? (
                <div>
                  <h4 className="font-semibold text-gray-900 mb-2">📷 Photos</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedListing.photo_urls.map((url, index) => (
                      <div key={index} className="border border-gray-200 rounded p-2 text-center">
                        <p className="text-gray-500 text-sm">Photo {index + 1}</p>
                        <p className="text-xs text-gray-400 break-all">{url}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <p className="text-yellow-800 font-medium">⚠️ No photos provided</p>
                  <p className="text-yellow-700 text-sm">Consider rejecting if photos are required for verification.</p>
                </div>
              )}

              {/* Safety Alerts */}
              {isExpired(selectedListing.expiry_date) && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <p className="text-red-800 font-medium">❌ This medication is expired</p>
                  <p className="text-red-700 text-sm">Expired medications should not be approved for sharing.</p>
                </div>
              )}

              {isExpiringSoon(selectedListing.expiry_date) && !isExpired(selectedListing.expiry_date) && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <p className="text-orange-800 font-medium">⚠️ This medication expires soon</p>
                  <p className="text-orange-700 text-sm">Consider if there's enough time for safe transfer and use.</p>
                </div>
              )}

              {/* Verification Decision */}
              <div>
                <Label className="text-base font-semibold">Verification Decision</Label>
                <RadioGroup
                  value={verificationData.approved ? 'approve' : 'reject'}
                  onValueChange={(value: string) => 
                    setVerificationData(prev => ({ ...prev, approved: value === 'approve' }))
                  }
                  className="mt-2"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="approve" id="approve" />
                    <Label htmlFor="approve" className="text-green-700 font-medium">
                      ✅ Approve - Safe for sharing
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="reject" id="reject" />
                    <Label htmlFor="reject" className="text-red-700 font-medium">
                      ❌ Reject - Safety concerns
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              {/* Notes */}
              <div>
                <Label htmlFor="verification_notes">
                  {verificationData.approved ? 'Approval Notes (Optional)' : 'Rejection Reason (Required)'}
                </Label>
                <Textarea
                  id="verification_notes"
                  value={verificationData.notes}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setVerificationData(prev => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder={verificationData.approved ? 
                    'Any additional notes for the donor...' :
                    'Explain why this listing cannot be approved (visible to donor)...'
                  }
                  rows={3}
                  required={!verificationData.approved}
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowVerificationDialog(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmitVerification}
                  disabled={isLoading || (!verificationData.approved && !verificationData.notes.trim())}
                  className={`flex-1 ${verificationData.approved ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}`}
                >
                  {isLoading ? '⏳ Submitting...' : 
                   verificationData.approved ? '✅ Approve Listing' : '❌ Reject Listing'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}