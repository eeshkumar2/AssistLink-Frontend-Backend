import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TextInput,
  Dimensions,
  StatusBar,
  Modal,
  Platform,
  Animated,
  Easing
} from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { api } from './api/client';

const { width } = Dimensions.get('window');

// Calculate tab width based on screen width and padding
const TAB_BAR_PADDING = 4;
const CONTAINER_PADDING = 20;
const TAB_WIDTH = (width - (CONTAINER_PADDING * 2) - (TAB_BAR_PADDING * 2)) / 3;

const COLORS = {
  background: '#F8F9FA',
  primaryGreen: '#059669',      // <--- UPDATED DARKER GREEN
  primaryGreenLight: '#ECFDF5', // <--- UPDATED MINT LIGHT GREEN
  urgentRed: '#DC2626',
  urgentRedLight: '#FEE2E2',
  darkText: '#1A1A1A',
  grayText: '#6B7280',
  white: '#FFFFFF',
  border: '#E5E7EB'
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

type TabType = 'exam' | 'daily' | 'urgent';

const NewRequestScreen = ({ navigation }: any) => {
  const [activeTab, setActiveTab] = useState<TabType>('exam');
  
  // Animation Value: 0 = Exam, 1 = Daily, 2 = Urgent
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let toValue = 0;
    if (activeTab === 'daily') toValue = 1;
    if (activeTab === 'urgent') toValue = 2;

    Animated.timing(slideAnim, {
      toValue,
      duration: 300,
      useNativeDriver: false,
      easing: Easing.out(Easing.ease),
    }).start();
  }, [activeTab]);

  // Interpolations
  const translateX = slideAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0, TAB_WIDTH, TAB_WIDTH * 2],
  });

  const backgroundColor = slideAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [COLORS.primaryGreen, COLORS.primaryGreen, COLORS.urgentRed],
  });

  const [selectedAssistance, setSelectedAssistance] = useState<string>('scribe');
  const [selectedUrgency, setSelectedUrgency] = useState<string | null>(null);

  const [isPickerVisible, setPickerVisible] = useState(false);
  const [pickerStep, setPickerStep] = useState<'date' | 'time'>('date');
  const [currentPickingMode, setCurrentPickingMode] = useState<'exam' | 'daily'>('exam');
  
  const [examDateTime, setExamDateTime] = useState('Select Date & Time');
  const [dailyDateTime, setDailyDateTime] = useState('Select Date & Time');
  const [tempDate, setTempDate] = useState('');
  const [viewDate, setViewDate] = useState(new Date());

  const openPicker = (mode: 'exam' | 'daily') => {
    setCurrentPickingMode(mode);
    setPickerStep('date');
    setViewDate(new Date());
    setPickerVisible(true);
  };

  const changeMonth = (increment: number) => {
    const newDate = new Date(viewDate);
    newDate.setMonth(newDate.getMonth() + increment);
    setViewDate(newDate);
  };

  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const handleDateSelect = (day: number) => {
    const year = viewDate.getFullYear();
    const month = MONTH_NAMES[viewDate.getMonth()].substring(0, 3);
    const dateStr = `${month} ${day}, ${year}`;
    setTempDate(dateStr);
    setPickerStep('time'); 
  };

  const handleTimeSelect = (time: string) => {
    const fullDateTime = `${tempDate}, ${time}`;
    if (currentPickingMode === 'exam') {
      setExamDateTime(fullDateTime);
    } else {
      setDailyDateTime(fullDateTime);
    }
    setPickerVisible(false);
  };

  const goToMatchmaking = () => {
    // Build a simple payload to help filter caregivers and pre-fill booking
    const payload: any = {
      serviceType: activeTab === 'exam' ? 'exam_assistance' : 'daily_care',
      assistanceType: activeTab === 'exam' ? selectedAssistance : null,
      examDateTime: examDateTime,
      dailyDateTime: dailyDateTime,
      locationText,
    };
    navigation.navigate('MatchmakingScreen', payload);
  };

  const renderCalendar = () => {
    const daysInMonth = getDaysInMonth(viewDate);
    const firstDayOffset = getFirstDayOfMonth(viewDate);
    const startingBlanks = Array.from({ length: firstDayOffset });
    const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const totalSlots = startingBlanks.length + daysArray.length;
    const remainder = totalSlots % 7;
    const fillersNeeded = remainder === 0 ? 0 : 7 - remainder;
    const trailingFillers = Array.from({ length: fillersNeeded });

    return (
      <View style={styles.calendarGrid}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <Text key={d} style={styles.calendarDayLabel}>{d}</Text>
        ))}
        {startingBlanks.map((_, i) => (
          <View key={`start-${i}`} style={[styles.calendarCell, { backgroundColor: 'transparent' }]} />
        ))}
        {daysArray.map((day) => (
          <TouchableOpacity 
            key={day} 
            style={styles.calendarCell} 
            onPress={() => handleDateSelect(day)}
          >
            <Text style={styles.calendarDateText}>{day}</Text>
          </TouchableOpacity>
        ))}
        {trailingFillers.map((_, i) => (
            <View key={`end-${i}`} style={[styles.calendarCell, { backgroundColor: 'transparent' }]} />
        ))}
      </View>
    );
  };

  const renderDateTimePicker = () => (
    <Modal visible={isPickerVisible} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            {pickerStep === 'date' ? (
              <View style={styles.dateHeaderContainer}>
                <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.navArrow}>
                  <Icon name="chevron-left" size={28} color={COLORS.darkText} />
                </TouchableOpacity>
                <Text style={styles.modalTitle}>
                  {MONTH_NAMES[viewDate.getMonth()]} {viewDate.getFullYear()}
                </Text>
                <TouchableOpacity onPress={() => changeMonth(1)} style={styles.navArrow}>
                    <Icon name="chevron-right" size={28} color={COLORS.darkText} />
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={styles.modalTitle}>Select Time</Text>
            )}
            <TouchableOpacity onPress={() => setPickerVisible(false)} style={styles.closeButton}>
              <Icon name="close" size={24} color={COLORS.darkText} />
            </TouchableOpacity>
          </View>
          {pickerStep === 'date' ? renderCalendar() : (
            <ScrollView style={{ maxHeight: 300 }}>
              {['08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM'].map((time) => (
                <TouchableOpacity 
                  key={time} 
                  style={styles.timeOption}
                  onPress={() => handleTimeSelect(time)}
                >
                  <Text style={styles.timeText}>{time}</Text>
                  <Icon name="clock-outline" size={20} color={COLORS.grayText} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );

  const renderTabs = () => (
    <View style={styles.tabContainer}>
      <Text style={styles.sectionTitle}>Service Type</Text>
      
      {/* Tab Bar Container */}
      <View style={styles.tabBar}>
        {/* Animated Sliding Indicator */}
        <Animated.View 
          style={[
            styles.animatedIndicator, 
            { 
              transform: [{ translateX }],
              backgroundColor: backgroundColor
            }
          ]} 
        />

        {['exam', 'daily', 'urgent'].map((tab) => {
          const isActive = activeTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              style={styles.tabButton}
              onPress={() => setActiveTab(tab as TabType)}
              activeOpacity={0.8}
            >
              <Icon 
                name={tab === 'exam' ? 'book-open-page-variant' : tab === 'daily' ? 'hand-heart' : 'alarm-light'} 
                size={20} 
                // Color changes based on active state
                color={isActive ? COLORS.white : COLORS.grayText} 
              />
              <Text style={[
                  styles.tabText, 
                  isActive && styles.activeTabText
                ]}>
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  const [locationText, setLocationText] = useState('');

  const renderLocationSection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Location</Text>
      <View style={styles.locationInputContainer}>
        <Icon name="map-marker" size={20} color={COLORS.primaryGreen} style={{ marginRight: 8 }} />
        <TextInput 
          style={styles.locationInput} 
          placeholder="Campus Center, Room 304" 
          placeholderTextColor={COLORS.grayText}
          value={locationText}
          onChangeText={setLocationText}
        />
        <Icon name="crosshairs-gps" size={20} color={COLORS.grayText} />
      </View>
      <View style={styles.mapContainer}>
        <View style={[styles.mapImage, { backgroundColor: '#2C3E50', justifyContent: 'center', alignItems: 'center' }]}>
              <Text style={{color: 'white'}}>Map View Placeholder</Text>
        </View>
      </View>
    </View>
  );

  const renderExamContent = () => (
    <>
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Exam Details</Text>
        <Text style={styles.subLabel}>Subject / Course</Text>
        <View style={styles.inputContainer}>
          <TextInput style={styles.input} placeholder="e.g. Calculus II, History 101" placeholderTextColor={COLORS.grayText} />
          <Icon name="book-open-variant" size={20} color={COLORS.primaryGreen} />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.subLabel}>Assistance Required</Text>
        <View style={styles.gridContainer}>
          {['scribe', 'reader'].map((type) => (
            <TouchableOpacity 
              key={type}
              style={[styles.gridButton, selectedAssistance === type && styles.gridButtonActive]}
              onPress={() => setSelectedAssistance(type)}
            >
              <Icon 
                name={type === 'scribe' ? 'fountain-pen-tip' : 'account-voice'} 
                size={24} 
                color={selectedAssistance === type ? COLORS.darkText : COLORS.grayText} 
              />
              <Text style={styles.gridButtonText}>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </Text>
              {selectedAssistance === type && 
                <Icon name="check-circle" size={16} color={COLORS.primaryGreen} style={styles.checkIcon} />
              }
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Schedule</Text>
        <Text style={styles.subLabel}>Exam Date & Time</Text>
        <TouchableOpacity 
          style={styles.inputContainer} 
          onPress={() => openPicker('exam')}
        >
          <Text style={[styles.inputText, examDateTime === 'Select Date & Time' && {color: COLORS.grayText}]}>
            {examDateTime}
          </Text>
          <Icon name="calendar-clock" size={20} color={COLORS.primaryGreen} />
        </TouchableOpacity>
      </View>

      {renderLocationSection()}

      <TouchableOpacity style={styles.mainButton} onPress={goToMatchmaking}>
        <Text style={styles.mainButtonText}>Find Caregiver</Text>
        <Icon name="magnify" size={24} color="white" style={{ marginLeft: 8 }} />
      </TouchableOpacity>
    </>
  );

  const renderDailyContent = () => (
    <>
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Schedule</Text>
        <Text style={styles.subLabel}>Date & Start Time</Text>
        <TouchableOpacity 
          style={styles.inputContainer} 
          onPress={() => openPicker('daily')}
        >
          <Text style={[styles.inputText, dailyDateTime === 'Select Date & Time' && {color: COLORS.grayText}]}>
            {dailyDateTime}
          </Text>
          <Icon name="calendar-clock" size={20} color={COLORS.primaryGreen} />
        </TouchableOpacity>
      </View>
      
      {renderLocationSection()}
      
      <TouchableOpacity style={styles.mainButton} onPress={goToMatchmaking}>
        <Text style={styles.mainButtonText}>Post Request</Text>
        <Icon name="arrow-right" size={24} color="white" style={{ marginLeft: 8 }} />
      </TouchableOpacity>
    </>
  );

  const renderUrgentContent = () => (
    <>
      <View style={styles.emergencyBanner}>
        <Icon name="alarm-light" size={24} color="white" />
        <Text style={styles.emergencyBannerText}>EMERGENCY</Text>
      </View>

      <View style={styles.broadcastCard}>
        <View style={styles.broadcastIconContainer}>
          <Icon name="broadcast" size={24} color="#D93025" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.broadcastTitle}>Immediate Broadcast</Text>
          <Text style={styles.broadcastText}>
            Broadcast to caregivers within 5 miles instantly.
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Nature of Emergency</Text>
        <View style={styles.gridContainer}>
          {['Fall', 'Pain'].map((type) => (
              <TouchableOpacity 
                key={type}
                style={[
                  styles.gridButton, 
                  styles.urgentGridButton,
                  selectedUrgency === type && styles.urgentGridButtonActive
                ]}
                onPress={() => setSelectedUrgency(type)}
              >
                <Icon 
                  name={type === 'Fall' ? 'human-wheelchair' : 'bandage'} 
                  size={32} 
                  color={selectedUrgency === type ? COLORS.white : "#D93025"} 
                />
                <Text style={[
                  styles.urgentGridText, 
                  selectedUrgency === type && { color: COLORS.white }
                ]}>
                  {type}
                </Text>
              </TouchableOpacity>
          ))}
        </View>
      </View>

      {renderLocationSection()}

      {/* UPDATED: Navigates to EmergencyScreen */}
      <TouchableOpacity 
        style={styles.sosButton} 
        onPress={() => navigation.navigate('EmergencyScreen')}
      >
        <Text style={styles.sosButtonText}>BROADCAST SOS NOW</Text>
        <Icon name="broadcast" size={24} color="white" style={{ marginLeft: 8 }} />
      </TouchableOpacity>
    </>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Icon name="arrow-left" size={24} color={COLORS.darkText} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>New Request</Text>
        <TouchableOpacity>
            <Text style={styles.resetText}>Reset</Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        contentContainerStyle={styles.scrollContent} 
        showsVerticalScrollIndicator={false}
      >
        {renderTabs()}
        {activeTab === 'exam' && renderExamContent()}
        {activeTab === 'daily' && renderDailyContent()}
        {activeTab === 'urgent' && renderUrgentContent()}
      </ScrollView>

      {renderDateTimePicker()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 20, 
    paddingBottom: 10,
    paddingTop: Platform.OS === 'android' ? 40 : 10, 
    backgroundColor: COLORS.background 
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.darkText },
  backButton: { padding: 8, marginLeft: -8 },
  resetText: { color: COLORS.primaryGreen, fontWeight: '600', fontSize: 16 },
  
  scrollContent: { 
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 150, 
  },
  
  // Tabs with Animation
  tabContainer: { marginBottom: 24 },
  tabBar: { 
    flexDirection: 'row', 
    backgroundColor: '#EAEAEA', 
    borderRadius: 12, 
    padding: TAB_BAR_PADDING, 
    marginTop: 8,
    position: 'relative' // Needed for absolute positioning of animated view
  },
  animatedIndicator: {
    position: 'absolute',
    top: TAB_BAR_PADDING,
    left: TAB_BAR_PADDING,
    bottom: TAB_BAR_PADDING,
    width: TAB_WIDTH,
    borderRadius: 10,
    // Background color is handled by interpolation in the component
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2
  },
  tabButton: { 
    flex: 1, 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    paddingVertical: 10, 
    borderRadius: 10,
    zIndex: 1 // Ensure text sits above the animated background
  },
  // Removed static 'activeTabGreen' style
  tabText: { fontWeight: '600', fontSize: 14, color: COLORS.grayText, marginLeft: 4 },
  activeTabText: { color: 'white' },
  
  // General Sections
  section: { marginBottom: 24 },
  sectionLabel: { fontSize: 18, fontWeight: 'bold', color: COLORS.darkText, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.darkText, marginBottom: 4 },
  subLabel: { fontSize: 14, color: COLORS.darkText, marginBottom: 8, fontWeight: '500' },
  
  // Inputs
  inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primaryGreenLight, borderRadius: 12, paddingHorizontal: 16, height: 50 },
  input: { flex: 1, color: COLORS.darkText, fontSize: 16 },
  inputText: { flex: 1, fontSize: 16, color: COLORS.darkText },
  
  // Grid Buttons
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
  gridButton: { width: (width - 52) / 2, backgroundColor: COLORS.primaryGreenLight, padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', height: 60 },
  gridButtonActive: { backgroundColor: '#D1FAE5', borderWidth: 1, borderColor: COLORS.primaryGreen }, // UPDATED to match
  gridButtonText: { fontSize: 16, fontWeight: '600', color: COLORS.darkText, marginLeft: 8 },
  checkIcon: { position: 'absolute', top: 8, right: 8 },
  
  // Urgent Specific
  urgentGridButton: { backgroundColor: '#F3F4F6', flexDirection: 'column', height: 100 },
  urgentGridButtonActive: { backgroundColor: '#DC2626' }, 
  urgentGridText: { fontSize: 16, fontWeight: '600', color: COLORS.darkText, marginTop: 8, marginLeft: 0 },
  
  // Location
  locationInputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primaryGreenLight, borderTopLeftRadius: 12, borderTopRightRadius: 12, paddingHorizontal: 16, height: 50 },
  locationInput: { flex: 1, fontSize: 16, color: COLORS.darkText },
  mapContainer: { height: 120, borderRadius: 12, overflow: 'hidden', marginTop: -4 },
  mapImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  mapOverlay: { position: 'absolute', bottom: 10, left: 10, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  
  // Buttons
  mainButton: { backgroundColor: COLORS.primaryGreen, height: 56, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12, shadowColor: COLORS.primaryGreen, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  mainButtonText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  sosButton: { backgroundColor: '#DC2626', height: 56, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12, elevation: 4 },
  sosButtonText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  
  // Emergency Banner
  emergencyBanner: { backgroundColor: '#DC2626', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 12, marginBottom: 16 },
  emergencyBannerText: { color: 'white', fontSize: 18, fontWeight: 'bold', marginLeft: 8 },
  broadcastCard: { backgroundColor: '#FEE2E2', borderRadius: 12, padding: 16, flexDirection: 'row', marginBottom: 24 },
  broadcastIconContainer: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(220, 38, 38, 0.1)', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  broadcastTitle: { fontSize: 16, fontWeight: 'bold', color: '#991B1B', marginBottom: 4 },
  broadcastText: { fontSize: 14, color: '#B91C1C', lineHeight: 20 },

  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, minHeight: 400 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  dateHeaderContainer: { flexDirection: 'row', alignItems: 'center', flex: 1, justifyContent: 'center' },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.darkText, marginHorizontal: 16 },
  navArrow: { padding: 4 },
  closeButton: { position: 'absolute', right: 0 },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  calendarDayLabel: { width: '13%', textAlign: 'center', color: COLORS.grayText, marginBottom: 10, fontWeight: '600' },
  calendarCell: { width: '13%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 8, borderRadius: 8, backgroundColor: '#F3F4F6' },
  calendarDateText: { fontSize: 16, color: COLORS.darkText },
  timeOption: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border, flexDirection: 'row', justifyContent: 'space-between' },
  timeText: { fontSize: 16, color: COLORS.darkText },
});

export default NewRequestScreen;