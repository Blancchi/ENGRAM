import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { C, G, R } from '@/constants/engram';
import { DISCLAIMER_DETAILS, DISCLAIMER_SUMMARY, DISCLAIMER_TITLE } from '@/constants/disclaimer';

import { Button, GradientBorder, SheetModal } from './index';
import { Icon } from './icon';

/**
 * "Important Legal Disclaimer" card for the Letter of Wishes.
 * Used on the post-login Disclaimer screen and in the Letter editor.
 */
export function LegalDisclaimerCard({
  onViewDetails,
  style,
}: {
  /** When given, a "View Disclaimer Details" link is shown at the bottom of the card. */
  onViewDetails?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <GradientBorder gradient={G.cardBorder} width={1.5} radius={R.lg} fill="#0D1A40" style={style} innerStyle={d.cardInner}>
      <View style={d.cardHeader}>
        <View style={d.badge}>
          <Icon name="alert" size={24} color={C.cyan} />
        </View>
        <Text style={d.cardTitle} accessibilityRole="header">
          {DISCLAIMER_TITLE}
        </Text>
      </View>
      <Text style={d.cardText}>{DISCLAIMER_SUMMARY}</Text>
      {onViewDetails ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View Disclaimer Details"
          accessibilityHint="Opens the complete legal disclaimer"
          onPress={onViewDetails}
          style={({ pressed }) => [d.detailsLink, pressed && { opacity: 0.7 }]}>
          <Text style={d.detailsText}>View Disclaimer Details</Text>
          <Icon name="chevronRight" size={20} color={C.cyan} />
        </Pressable>
      ) : null}
    </GradientBorder>
  );
}

/** Modal with the complete Letter of Wishes disclaimer. */
export function DisclaimerDetailsModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <SheetModal visible={visible} onClose={onClose} style={d.sheet}>
      <Text style={d.sheetTitle} accessibilityRole="header">
        Letter of Wishes Disclaimer
      </Text>
      <ScrollView style={d.sheetBody} contentContainerStyle={{ gap: 16, paddingBottom: 4 }}>
        <Text style={d.sheetLead}>{DISCLAIMER_SUMMARY}</Text>
        {DISCLAIMER_DETAILS.map((item) => (
          <View key={item.heading} style={d.section}>
            <Text style={d.sectionHeading}>{item.heading}</Text>
            <Text style={d.sectionText}>{item.text}</Text>
          </View>
        ))}
      </ScrollView>
      <Button label="Close" size="md" onPress={onClose} />
    </SheetModal>
  );
}

const d = StyleSheet.create({
  cardInner: { padding: 18, gap: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    borderColor: C.violet,
    backgroundColor: '#14234A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: C.text },
  cardText: { fontSize: 14, lineHeight: 21, color: '#C3CBE0' },
  detailsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#2B3A68',
    paddingTop: 12,
    marginTop: 2,
    minHeight: 44,
    borderRadius: 6,
  },
  detailsText: { fontSize: 15, fontWeight: '700', color: C.cyan },

  sheet: { maxHeight: '88%', width: '100%', maxWidth: 520, alignSelf: 'center' },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: C.text },
  sheetBody: { flexGrow: 0 },
  sheetLead: { fontSize: 14.5, lineHeight: 22, color: C.textSoft },
  section: { gap: 4, borderLeftWidth: 2, borderLeftColor: C.violet, paddingLeft: 12 },
  sectionHeading: { fontSize: 15, fontWeight: '700', color: C.cyan },
  sectionText: { fontSize: 14, lineHeight: 21, color: '#C3CBE0' },
});
