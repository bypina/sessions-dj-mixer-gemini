import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  Pressable,
} from 'react-native';
// TODO: Re-enable RevenueCat with production API key
// import Purchases from 'react-native-purchases';

const BENEFITS = [
  'Change tempo',
  'Record your sessions',
  'Change key',
  'Use reverb, echo & filter',
  'Create your own prompts',
  'Play while off the app',
];

type PlanId = 'monthly' | 'yearly' | 'lifetime';

interface Plan {
  id: PlanId;
  label: string;
  price: string;
  detail: string;
  dailyLimit: string;
  badge?: string;
}

const PLANS: Plan[] = [
  { id: 'monthly', label: 'Monthly', price: '$9.99', detail: '/month', dailyLimit: '15 min/day' },
  { id: 'yearly', label: 'Yearly', price: '$79.99', detail: '/year', dailyLimit: '15 min/day', badge: 'Save 33%' },
  { id: 'lifetime', label: 'Lifetime', price: '$149.99', detail: 'one-time', dailyLimit: '15 min/day' },
];

interface PremiumBenefitsModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function PremiumBenefitsModal({
  visible,
  onClose,
}: PremiumBenefitsModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<PlanId>('yearly');
  const [loading, setLoading] = useState(false);

  const handlePurchase = async () => {
    // TODO: Re-enable RevenueCat purchase flow with production API key
    // setLoading(true);
    // try {
    //   const offerings = await Purchases.getOfferings();
    //   const current = offerings.current;
    //   if (!current) {
    //     console.warn('No offerings found in RevenueCat');
    //     setLoading(false);
    //     return;
    //   }
    //   const packageMap: Record<PlanId, string> = {
    //     monthly: '$rc_monthly',
    //     yearly: '$rc_annual',
    //     lifetime: '$rc_lifetime',
    //   };
    //   const packageId = packageMap[selectedPlan];
    //   const pkg = current.availablePackages.find(
    //     (p) => p.identifier === packageId
    //   );
    //   if (pkg) {
    //     await Purchases.purchasePackage(pkg);
    //     onClose();
    //   } else {
    //     console.warn(`Package "${packageId}" not found in current offering`);
    //   }
    // } catch (e: any) {
    //   if (e.userCancelled) {
    //     // User cancelled
    //   } else {
    //     console.error('Purchase error:', e);
    //   }
    // } finally {
    //   setLoading(false);
    // }
    console.log('Premium plan selected:', selectedPlan, '(RevenueCat not yet configured)');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>Premium</Text>
          <Text style={styles.subtitle}>Unlock everything</Text>

          <View style={styles.freeRow}>
            <Text style={styles.freeLabel}>Free</Text>
            <Text style={styles.freeLimit}>3 min/day</Text>
          </View>

          <ScrollView
            style={styles.listScroll}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {BENEFITS.map((benefit, i) => (
              <View key={i} style={styles.benefitRow}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.benefitText}>{benefit}</Text>
              </View>
            ))}
          </ScrollView>

          {/* Plan selector */}
          <View style={styles.plansContainer}>
            {PLANS.map((plan) => {
              const isSelected = selectedPlan === plan.id;
              return (
                <TouchableOpacity
                  key={plan.id}
                  style={[styles.planCard, isSelected && styles.planCardSelected]}
                  onPress={() => setSelectedPlan(plan.id)}
                  activeOpacity={0.8}
                >
                  {plan.badge && (
                    <View style={styles.badgeContainer}>
                      <Text style={styles.badgeText}>{plan.badge}</Text>
                    </View>
                  )}
                  <Text style={[styles.planLabel, isSelected && styles.planLabelSelected]}>
                    {plan.label}
                  </Text>
                  <Text style={[styles.planPrice, isSelected && styles.planPriceSelected]}>
                    {plan.price}
                  </Text>
                  <Text style={[styles.planDetail, isSelected && styles.planDetailSelected]}>
                    {plan.detail}
                  </Text>
                  <View style={[styles.limitBadge, isSelected && styles.limitBadgeSelected]}>
                    <Text style={[styles.limitText, isSelected && styles.limitTextSelected]}>
                      {plan.dailyLimit}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
            onPress={handlePurchase}
            activeOpacity={0.85}
            disabled={loading}
          >
            <Text style={styles.primaryButtonText}>
              {loading ? 'Loading...' : 'Continue'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>Not now</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#1a1a1e',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#333',
    padding: 24,
    paddingBottom: 20,
  },
  title: {
    color: '#FFD700',
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
  },
  subtitle: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  listScroll: {
    maxHeight: 170,
  },
  listContent: {
    paddingVertical: 4,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  bullet: {
    color: '#FFD700',
    fontSize: 16,
    marginRight: 10,
    fontWeight: '700',
  },
  benefitText: {
    color: '#fff',
    fontSize: 14,
    flex: 1,
  },
  plansContainer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  planCard: {
    flex: 1,
    backgroundColor: '#25252a',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#333',
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    position: 'relative',
  },
  planCardSelected: {
    borderColor: '#FFD700',
    backgroundColor: 'rgba(255,215,0,0.08)',
  },
  badgeContainer: {
    position: 'absolute',
    top: -10,
    backgroundColor: '#FFD700',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: {
    color: '#0e0e11',
    fontSize: 9,
    fontWeight: '800',
  },
  planLabel: {
    color: '#888',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  planLabelSelected: {
    color: '#FFD700',
  },
  planPrice: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  planPriceSelected: {
    color: '#fff',
  },
  planDetail: {
    color: '#666',
    fontSize: 11,
    marginTop: 2,
  },
  planDetailSelected: {
    color: '#999',
  },
  limitBadge: {
    marginTop: 8,
    backgroundColor: '#1a1a1e',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  limitBadgeSelected: {
    backgroundColor: 'rgba(255,215,0,0.15)',
  },
  limitText: {
    color: '#888',
    fontSize: 10,
    fontWeight: '700',
  },
  limitTextSelected: {
    color: '#FFD700',
  },
  freeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#25252a',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  freeLabel: {
    color: '#888',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  freeLimit: {
    color: '#666',
    fontSize: 13,
    fontWeight: '600',
  },
  primaryButton: {
    backgroundColor: '#FFD700',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#0e0e11',
    fontSize: 16,
    fontWeight: '700',
  },
  closeButton: {
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  closeButtonText: {
    color: '#666',
    fontSize: 14,
  },
});
