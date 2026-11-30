import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, Card, CardTitle, Muted, Notice, Screen, SelectField, SheetModal, TextBox, s } from '@/components/engram';
import { C } from '@/constants/engram';

const RELATIONSHIPS = ['Spouse', 'Child', 'Parent', 'Sibling', 'Friend', 'Other'];

export default function AddBeneficiaryScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [relationship, setRelationship] = useState('');
  const [message, setMessage] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <Screen title="Add / Edit Beneficiary" subtitle="Manage the people connected to your legacy.">
      <Card style={{ paddingVertical: 24 }}>
        <CardTitle>Beneficiary details</CardTitle>
        <Muted>Add someone you trust to your legacy plan.</Muted>
      </Card>

      <TextBox label="Full name" placeholder="Enter full name" value={fullName} onChangeText={setFullName} />
      <TextBox
        label="Email address"
        placeholder="name@example.com"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <SelectField
        label="Relationship"
        placeholder="Select relationship"
        value={relationship}
        chevron
        onPress={() => setPickerOpen(true)}
      />
      <TextBox
        label="Invitation message (optional)"
        placeholder="Add a short personal message..."
        value={message}
        onChangeText={setMessage}
        multiline
        style={{ minHeight: 70 }}
      />
      <Notice title="Privacy first">Access is denied until a policy explicitly allows it.</Notice>
      {/* TODO: create the beneficiary and send the invitation through the backend */}
      <Button label="Send invitation" onPress={() => undefined} />

      <SheetModal visible={pickerOpen} onClose={() => setPickerOpen(false)}>
        <Text style={s.cardTitle}>Select relationship</Text>
        <View>
          {RELATIONSHIPS.map((r) => (
            <Pressable
              key={r}
              onPress={() => {
                setRelationship(r);
                setPickerOpen(false);
              }}
              style={[s.listRow, s.divider]}>
              <Text style={[s.rowTitle, { flex: 1, fontWeight: r === relationship ? '800' : '500' }]}>{r}</Text>
              {r === relationship ? <Text style={{ color: C.cyan }}>Selected</Text> : null}
            </Pressable>
          ))}
        </View>
      </SheetModal>
    </Screen>
  );
}
