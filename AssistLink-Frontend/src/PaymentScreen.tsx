import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Alert, ActivityIndicator, Linking, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { api } from './api/client';
import { useAuth } from './context/AuthContext';

const THEME = {
  primary: "#059669",
  bg: "#F9FAFB",
  card: "#FFFFFF",
  text: "#111827",
  subText: "#4B5563",
};

export default function PaymentScreen({ route, navigation }: any) {
  const appointment = route.params?.appointment;
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);

  if (!appointment) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ fontSize: 16, marginBottom: 20 }}>Error: No appointment details found.</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.payBtn}>
          <Text style={styles.payText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const payNow = async () => {
    setCreatingOrder(true);
    try {
      // Step 1: Create payment order with Razorpay
      const amount = appointment.price || appointment.amount || 500;
      console.log('[PaymentScreen] Creating Razorpay payment order for booking:', appointment.id);
      
      const orderResponse = await api.createPaymentOrder({
        booking_id: appointment.id,
        amount: amount,
        currency: 'INR'
      });

      console.log('[PaymentScreen] Razorpay order created:', orderResponse.order_id);
      setCreatingOrder(false);
      
      // Step 2: Open Razorpay Checkout
      if (Platform.OS === 'web') {
        // For web, use Razorpay Checkout
        openRazorpayWebCheckout(orderResponse);
      } else {
        // For mobile, show WebView with Razorpay checkout
        setRazorpayOptions({
          key: orderResponse.key_id,
          amount: orderResponse.amount * 100, // Convert to paise
          currency: orderResponse.currency,
          order_id: orderResponse.order_id,
          name: 'AssistLink',
          description: `Payment for booking ${appointment.id}`,
          prefill: {
            email: user?.email || '',
            contact: user?.phone || '',
            name: user?.full_name || ''
          },
          theme: {
            color: '#059669'
          },
          handler: async (response: any) => {
            console.log('[PaymentScreen] Razorpay payment response:', response);
            await verifyPayment(response, orderResponse.order_id);
          },
          modal: {
            ondismiss: () => {
              setShowRazorpay(false);
              setLoading(false);
            }
          }
        });
        setShowRazorpay(true);
      }

    } catch (e: any) {
      console.error("[PaymentScreen] Error creating payment order:", e);
      setCreatingOrder(false);
      setLoading(false);
      Alert.alert("Error", e.message || "Failed to initialize payment. Please try again.");
    }
  };

  const openRazorpayWebCheckout = (orderResponse: any) => {
    // For web platform, use Razorpay checkout directly
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const checkRazorpay = () => {
        if ((window as any).Razorpay) {
          const Razorpay = (window as any).Razorpay;
          const options = {
            key: orderResponse.key_id,
            amount: orderResponse.amount * 100, // Convert to paise
            currency: orderResponse.currency,
            order_id: orderResponse.order_id,
            name: 'AssistLink',
            description: `Payment for booking ${appointment.id}`,
            prefill: {
              email: user?.email || '',
              contact: user?.phone || '',
              name: user?.full_name || ''
            },
            theme: {
              color: '#059669'
            },
            handler: async (response: any) => {
              console.log('[PaymentScreen] Razorpay payment success:', response);
              setLoading(true);
              await verifyPayment(response, orderResponse.order_id);
            },
            modal: {
              ondismiss: () => {
                console.log('[PaymentScreen] Razorpay modal dismissed');
                setLoading(false);
              }
            }
          };

          try {
            const razorpay = new Razorpay(options);
            razorpay.open();
            setLoading(true);
          } catch (error) {
            console.error('[PaymentScreen] Error opening Razorpay:', error);
            Alert.alert("Error", "Failed to open payment gateway. Please try again.");
            setLoading(false);
          }
        } else {
          // Wait a bit and try again if script is still loading (max 5 seconds)
          let attempts = 0;
          const maxAttempts = 50;
          const checkInterval = setInterval(() => {
            attempts++;
            if ((window as any).Razorpay) {
              clearInterval(checkInterval);
              checkRazorpay();
            } else if (attempts >= maxAttempts) {
              clearInterval(checkInterval);
              Alert.alert("Error", "Payment gateway failed to load. Please refresh and try again.");
              setLoading(false);
            }
          }, 100);
        }
      };
      
      checkRazorpay();
    } else {
      // For mobile (Android/iOS), open Razorpay in browser or use deep link
      // For now, we'll open the Razorpay checkout URL in browser
      const checkoutUrl = `https://checkout.razorpay.com/v1/checkout.html?key=${orderResponse.key_id}&amount=${orderResponse.amount * 100}&currency=${orderResponse.currency}&order_id=${orderResponse.order_id}&name=AssistLink&description=Payment for booking ${appointment.id}&prefill[email]=${user?.email || ''}&prefill[contact]=${user?.phone || ''}&prefill[name]=${user?.full_name || ''}&theme[color]=059669`;
      
      Linking.openURL(checkoutUrl).catch(err => {
        console.error('[PaymentScreen] Error opening Razorpay URL:', err);
        Alert.alert("Error", "Failed to open payment gateway. Please try again.");
        setLoading(false);
      });
    }
  };

  const verifyPayment = async (paymentData: any, orderId: string) => {
    try {
      console.log('[PaymentScreen] Verifying payment:', paymentData);
      
      const verifyResponse = await api.verifyPayment({
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentData.razorpay_payment_id,
        razorpay_signature: paymentData.razorpay_signature
      });

      if (verifyResponse.success) {
        Alert.alert(
          "Success", 
          "Payment confirmed successfully! Chat has been enabled.",
          [
            {
              text: "Open Chat",
              onPress: () => {
                // Navigate to ChatList to see the enabled chat
                navigation.navigate('ChatList');
              }
            },
            {
              text: "OK",
              onPress: () => {
                navigation.navigate('CareRecipientDashboard');
              }
            }
          ]
        );
      } else {
        Alert.alert("Error", verifyResponse.message || "Payment verification failed.");
      }
    } catch (e: any) {
      console.error("[PaymentScreen] Payment verification error:", e);
      Alert.alert("Error", e.message || "Payment verification failed. Please contact support.");
    } finally {
      setLoading(false);
    }
  };

  // Load Razorpay script for web
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && !(window as any).Razorpay) {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
           <Icon name="arrow-left" size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Confirm Payment</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.card}>
          <Image 
            source={{ 
              uri: appointment.image || appointment.caregiver?.profile_photo_url || 'https://i.pravatar.cc/150?u=caregiver' 
            }} 
            style={styles.avatar} 
          />
          <Text style={styles.name}>
            {appointment.caregiver?.full_name || appointment.caregiver || 'Caregiver'}
          </Text>
          <Text style={styles.role}>
            {appointment.role || appointment.service_type || 'Service'}
          </Text>

          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.label}>Service</Text>
            <Text style={styles.value}>
              {appointment.service || appointment.service_type || 'N/A'}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Date</Text>
            <Text style={styles.value}>
              {appointment.date || (appointment.scheduled_date ? new Date(appointment.scheduled_date).toLocaleDateString() : 'N/A')}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Time</Text>
            <Text style={styles.value}>
              {appointment.time || (appointment.scheduled_date ? new Date(appointment.scheduled_date).toLocaleTimeString() : 'N/A')}
            </Text>
          </View>

          <View style={styles.amountBox}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.amount}>₹{appointment.price || 500}</Text>
          </View>

          <TouchableOpacity 
            style={[styles.payBtn, (loading || creatingOrder) && styles.payBtnDisabled]} 
            onPress={payNow} 
            disabled={loading || creatingOrder}
          >
            {(loading || creatingOrder) ? (
               <ActivityIndicator color="#fff" />
            ) : (
               <Text style={styles.payText}>Pay Now</Text>
            )}
          </TouchableOpacity>
          
          {(creatingOrder || loading) && (
            <Text style={styles.loadingText}>
              {creatingOrder ? 'Creating payment order...' : 'Processing payment...'}
            </Text>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  header: { 
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', 
    padding: 20, paddingBottom: 10 
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#000' },
  
  content: { padding: 20 },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.05, shadowRadius: 10, elevation: 3,
  },
  avatar: { width: 80, height: 80, borderRadius: 40, marginBottom: 12 },
  name: { fontSize: 20, fontWeight: '700', color: THEME.text },
  role: { color: THEME.subText, marginBottom: 20, fontSize: 14 },

  divider: { width: '100%', height: 1, backgroundColor: '#F3F4F6', marginBottom: 20 },

  row: {
    width: '100%', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14,
  },
  label: { color: THEME.subText, fontSize: 15 },
  value: { color: THEME.text, fontWeight: '600', fontSize: 15 },

  amountBox: {
    width: '100%', marginVertical: 24, padding: 16, borderRadius: 14,
    backgroundColor: '#ECFDF5', flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', borderWidth: 1, borderColor: '#D1FAE5'
  },
  totalLabel: { fontSize: 16, color: '#065F46' },
  amount: { fontSize: 22, fontWeight: 'bold', color: '#059669' },

  payBtn: {
    backgroundColor: THEME.primary, width: '100%', paddingVertical: 16,
    borderRadius: 14, alignItems: 'center',
    shadowColor: THEME.primary, shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.2, shadowRadius: 8, elevation: 4,
  },
  payBtnDisabled: { opacity: 0.7 },
  payText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  loadingText: {
    marginTop: 12,
    fontSize: 12,
    color: THEME.subText,
    textAlign: 'center'
  },
});

