/**
 * The app's vocabulary of native controls, built on SwiftUI. Screens use these and never import
 * `@expo/ui` themselves, so an Android version means porting this folder, not the features.
 */
import {
  Button,
  Chart,
  ContentUnavailableView,
  DatePicker,
  Host,
  HStack,
  Image,
  LabeledContent,
  List,
  Menu,
  Picker,
  ProgressView,
  Section,
  Spacer,
  Stepper,
  Text,
  TextField,
  Toggle,
  useNativeState,
  VStack,
  type ButtonProps,
  type TextFieldRef,
} from '@expo/ui/swift-ui';
import {
  accessibilityElement,
  accessibilityIdentifier,
  accessibilityHidden,
  accessibilityLabel,
  aspectRatio,
  autocorrectionDisabled,
  buttonStyle,
  clipShape,
  contentShape,
  controlSize,
  disabled as disabledModifier,
  font,
  foregroundStyle,
  frame,
  keyboardType,
  listRowSeparator,
  listStyle,
  multilineTextAlignment,
  monospacedDigit,
  padding,
  onSubmit,
  pickerStyle,
  resizable,
  shapes,
  submitLabel,
  tag,
  textInputAutocapitalization,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { useState, type ReactElement, type ReactNode, type Ref } from 'react';
import { StyleSheet, TextInput, useWindowDimensions, type ColorValue } from 'react-native';

import { openKeyboardIn } from './keyboardLanguage';
import { colors } from './theme';

export type Symbol = NonNullable<ButtonProps['systemImage']>;

const secondary = foregroundStyle({ type: 'hierarchical', style: 'secondary' });
const tertiary = foregroundStyle({ type: 'hierarchical', style: 'tertiary' });
/** Static views ignore the testID prop, so they get the identifier as a modifier. */
const identified = (testID?: string) => (testID ? [accessibilityIdentifier(testID)] : []);
const fullWidth = frame({ maxWidth: Infinity });

export function Screen({ testID, children }: { testID?: string; children: ReactNode }) {
  return (
    <Host style={{ flex: 1 }}>
      <List testID={testID} modifiers={[listStyle('insetGrouped')]}>
        {children}
      </List>
    </Host>
  );
}

export function Group(props: { title?: string; footer?: string; children: ReactNode }) {
  return (
    <Section title={props.title} footer={props.footer ? <Text>{props.footer}</Text> : undefined}>
      {props.children}
    </Section>
  );
}

function RowText({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <VStack alignment="leading" spacing={2}>
      <Text>{title}</Text>
      {subtitle ? <Text modifiers={[font({ textStyle: 'subheadline' }), secondary]}>{subtitle}</Text> : null}
    </VStack>
  );
}

interface RowProps {
  title: string;
  subtitle?: string;
  symbol?: Symbol;
  testID: string;
  onPress: () => void;
}

function PressableRow({ title, subtitle, symbol, testID, onPress, children }: RowProps & { children: ReactNode }) {
  return (
    <Button testID={testID} onPress={onPress} modifiers={[buttonStyle('plain')]}>
      <HStack spacing={12} modifiers={[contentShape(shapes.rectangle())]}>
        {symbol ? <Image systemName={symbol} color={colors.blue} modifiers={[font({ textStyle: 'title3' }), frame({ minWidth: 28 })]} /> : null}
        <RowText title={title} subtitle={subtitle} />
        <Spacer />
        {children}
      </HStack>
    </Button>
  );
}

export function NavigationRow({ value, valueLabel, ...row }: RowProps & { value?: string; valueLabel?: string }) {
  return (
    <PressableRow {...row}>
      {value ? (
        <Text modifiers={[secondary, monospacedDigit(), ...(valueLabel ? [accessibilityLabel(valueLabel)] : [])]}>{value}</Text>
      ) : null}
      <Image systemName="chevron.right" modifiers={[font({ textStyle: 'footnote', weight: 'semibold' }), tertiary]} />
    </PressableRow>
  );
}

/** A row that does something, named by the word at its end. No chevron: it does not only open a screen. */
export function OfferRow({ action, ...row }: RowProps & { action: string }) {
  return (
    <PressableRow {...row}>
      <Text modifiers={[foregroundStyle(colors.blue)]}>{action}</Text>
    </PressableRow>
  );
}

export function ValueRow(props: { label: string; value: string; testID?: string }) {
  return (
    <LabeledContent
      label={props.label}
      modifiers={props.testID ? [accessibilityElement('combine'), ...identified(props.testID)] : []}
    >
      <Text modifiers={[monospacedDigit()]}>{props.value}</Text>
    </LabeledContent>
  );
}

export function TextRow({ children, testID }: { children: string; testID?: string }) {
  return <Text modifiers={identified(testID)}>{children}</Text>;
}

export function ActionRow(props: { title: string; symbol?: Symbol; testID: string; onPress: () => void }) {
  return <Button testID={props.testID} label={props.title} systemImage={props.symbol} onPress={props.onPress} />;
}

/** A picture from a file, as wide as the row allows. */
export function PhotoRow({ uri, label, testID }: { uri: string; label: string; testID: string }) {
  return (
    <Image
      uiImage={uri}
      modifiers={[
        resizable(),
        aspectRatio({ contentMode: 'fit' }),
        clipShape('roundedRectangle', 12),
        frame({ maxWidth: Infinity, maxHeight: 220 }),
        accessibilityLabel(label),
        ...identified(testID),
      ]}
    />
  );
}

/** The one main action of a screen. */
export function PrimaryButton(props: { title: string; testID: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Button
      testID={props.testID}
      onPress={props.onPress}
      modifiers={[
        buttonStyle('borderedProminent'),
        controlSize('large'),
        disabledModifier(props.disabled ?? false),
        // The line would start under the centred title, in the middle of the row.
        listRowSeparator('hidden', 'bottom'),
      ]}
    >
      <Text modifiers={[font({ textStyle: 'headline' }), fullWidth]}>{props.title}</Text>
    </Button>
  );
}

export function ToggleRow(props: {
  label: string;
  value: boolean;
  testID: string;
  onChange: (value: boolean) => void;
}) {
  return <Toggle testID={props.testID} label={props.label} isOn={props.value} onIsOnChange={props.onChange} />;
}

export function TimeRow(props: {
  label: string;
  value: { hour: number; minute: number };
  testID: string;
  onChange: (value: { hour: number; minute: number }) => void;
}) {
  return (
    <DatePicker
      testID={props.testID}
      title={props.label}
      displayedComponents={['hourAndMinute']}
      selection={new Date(2000, 0, 1, props.value.hour, props.value.minute)}
      onDateChange={(date) => props.onChange({ hour: date.getHours(), minute: date.getMinutes() })}
    />
  );
}

export function StepperRow(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  testID: string;
  onChange: (value: number) => void;
}) {
  return (
    <Stepper
      testID={props.testID}
      label={props.label}
      value={props.value}
      min={props.min}
      max={props.max}
      step={props.step}
      onValueChange={props.onChange}
    />
  );
}

export type FieldRef = TextFieldRef;

/** What kind of text a field takes: it decides the keyboard, its language and the corrections. */
const FIELD_KINDS = {
  japanese: { language: 'ja', modifiers: [textInputAutocapitalization('never')] },
  /** Meanings are written like in a dictionary, without a capital letter. */
  english: { language: 'en', modifiers: [textInputAutocapitalization('never')] },
  name: { language: null, modifiers: [textInputAutocapitalization('words'), autocorrectionDisabled()] },
  link: { language: null, modifiers: [keyboardType('url'), textInputAutocapitalization('never'), autocorrectionDisabled()] },
} as const;

export function FieldRow({ ref, ...props }: {
  kind: keyof typeof FIELD_KINDS;
  placeholder: string;
  testID: string;
  /** Read once, when the field appears. */
  initial?: string;
  autoFocus?: boolean;
  onChange: (text: string) => void;
  /** The key at the bottom right of the keyboard and what it does. */
  returnKey: 'next' | 'done' | 'go';
  onReturn: () => void;
  ref?: Ref<FieldRef>;
}) {
  const text = useNativeState(props.initial ?? '');
  const { language, modifiers } = FIELD_KINDS[props.kind];
  // The native field would take the focus again each time it is scrolled into view.
  const [opened, setOpened] = useState(false);
  return (
    <TextField
      ref={ref}
      testID={props.testID}
      text={text}
      placeholder={props.placeholder}
      autoFocus={props.autoFocus && !opened}
      onTextChange={props.onChange}
      onFocusChange={(focused) => {
        if (!focused) return;
        setOpened(true);
        openKeyboardIn(language);
      }}
      modifiers={[...modifiers, submitLabel(props.returnKey), onSubmit(props.onReturn)]}
    />
  );
}

export function ProgressRow(props: { label: string; value: number | null; testID?: string }) {
  return (
    <ProgressView testID={props.testID} value={props.value}>
      <Text>{props.label}</Text>
    </ProgressView>
  );
}

/** Thin bar for the top of a screen. */
export function ProgressLine({ value, label }: { value: number; label: string }) {
  return (
    <Host matchContents={{ vertical: true }}>
      <ProgressView value={value} modifiers={[accessibilityLabel(label)]} />
    </Host>
  );
}

export function EmptyState(props: {
  title: string;
  symbol: Symbol;
  message: string;
  testID?: string;
  action?: { title: string; testID: string; onPress: () => void };
}) {
  return (
    <Host style={{ flex: 1 }}>
      <VStack spacing={16}>
        <ContentUnavailableView
          // Without 'contain' the view's identifier would replace the one of its button.
          modifiers={props.testID ? [accessibilityElement('contain'), ...identified(props.testID)] : []}
          title={props.title}
          systemImage={props.symbol}
          description={props.message}
          actions={
            props.action ? (
              <Button
                testID={props.action.testID}
                label={props.action.title}
                onPress={props.action.onPress}
                modifiers={[buttonStyle('borderedProminent'), controlSize('large')]}
              />
            ) : undefined
          }
        />
      </VStack>
    </Host>
  );
}

export function BarChart(props: { bars: { x: string; y: number }[]; label: string; testID: string }) {
  return (
    <Chart
      testID={props.testID}
      type="bar"
      data={props.bars.map((bar) => ({ ...bar, color: colors.blue }))}
      showGrid
      barStyle={{ cornerRadius: 3 }}
      modifiers={[frame({ height: 160 }), accessibilityLabel(props.label)]}
    />
  );
}

export interface MenuItem {
  title: string;
  symbol?: Symbol;
  testID: string;
  destructive?: boolean;
  onPress: () => void;
}

function menuButtons(items: MenuItem[]): ReactElement[] {
  return items.map((item) => (
    <Button
      key={item.testID}
      testID={item.testID}
      label={item.title}
      systemImage={item.symbol}
      role={item.destructive ? 'destructive' : 'default'}
      onPress={item.onPress}
    />
  ));
}

/** A row that opens a menu: of actions for the item it shows, or of values to choose from. The sign at its end says which. */
export function MenuRow(props: {
  title: string;
  subtitle?: string;
  value: string;
  /** A mark before the value. */
  symbol?: { name: Symbol; label: string };
  opens: 'actions' | 'choices';
  testID: string;
  items: MenuItem[];
}) {
  const stacked = useWindowDimensions().fontScale > 1.4;
  const value = (
    <HStack spacing={6}>
      {props.symbol ? (
        <Image systemName={props.symbol.name} color={colors.orange} modifiers={[font({ textStyle: 'subheadline' }), accessibilityLabel(props.symbol.label)]} />
      ) : null}
      <Text modifiers={[font({ textStyle: 'subheadline' }), secondary]}>{props.value}</Text>
    </HStack>
  );
  return (
    <Menu
      testID={props.testID}
      modifiers={[buttonStyle('plain')]}
      label={
        <HStack modifiers={[contentShape(shapes.rectangle())]}>
          <VStack alignment="leading">
            <RowText title={props.title} subtitle={props.subtitle} />
            {stacked ? value : null}
          </VStack>
          <Spacer />
          {stacked ? null : value}
          <Image
            systemName={props.opens === 'actions' ? 'ellipsis' : 'chevron.up.chevron.down'}
            modifiers={[font({ textStyle: 'footnote', weight: 'semibold' }), tertiary, accessibilityHidden()]}
          />
        </HStack>
      }
    >
      {menuButtons(props.items)}
    </Menu>
  );
}

/** The bar adds 4 pt on each side. With them a symbol gets a round 44 pt button, like the system ones. */
const barItem = [frame({ minWidth: 36, minHeight: 44 }), contentShape(shapes.rectangle())];
/** Inside a group only the outer items get that extra space. */
const groupedBarItem = [frame({ minWidth: 44, minHeight: 44 }), contentShape(shapes.rectangle())];

/** Native header buttons have no testID, so header items are SwiftUI views placed in the bar. */
export function HeaderMenu(props: { label: string; symbol: Symbol; testID: string; grouped?: boolean; items: MenuItem[] }) {
  return (
    <Host matchContents>
      <Menu
        testID={props.testID}
        modifiers={[accessibilityLabel(props.label)]}
        label={<Image systemName={props.symbol} size={18} modifiers={props.grouped ? groupedBarItem : barItem} />}
      >
        {menuButtons(props.items)}
      </Menu>
    </Host>
  );
}

export function HeaderButton(props: {
  label: string;
  symbol?: Symbol;
  testID: string;
  disabled?: boolean;
  grouped?: boolean;
  onPress: () => void;
}) {
  return (
    <Host matchContents>
      <Button
        testID={props.testID}
        onPress={props.onPress}
        modifiers={[disabledModifier(props.disabled ?? false), accessibilityLabel(props.label)]}
      >
        {props.symbol ? (
          <Image systemName={props.symbol} size={18} modifiers={props.grouped ? groupedBarItem : barItem} />
        ) : (
          <Text modifiers={barItem}>{props.label}</Text>
        )}
      </Button>
    </Host>
  );
}

/** Equal buttons side by side, each with a small line above its title. */
export function ChoiceBar(props: {
  /** `suggested` marks what the app would choose. */
  choices: { title: string; detail: string; label: string; suggested?: boolean; color: ColorValue; testID: string; onPress: () => void }[];
}) {
  // At accessibility text sizes four titles do not fit in one line.
  const perRow = useWindowDimensions().fontScale > 1.4 ? 2 : props.choices.length;
  const rows = Array.from({ length: Math.ceil(props.choices.length / perRow) }, (_, row) =>
    props.choices.slice(row * perRow, (row + 1) * perRow),
  );
  return (
    <Host matchContents={{ vertical: true }}>
      <VStack spacing={8}>
        {rows.map((row) => (
          <HStack key={row[0].testID} spacing={8}>
            {row.map((choice) => (
              <Button
                key={choice.testID}
                testID={choice.testID}
                onPress={choice.onPress}
                modifiers={[
                  buttonStyle('bordered'),
                  controlSize('large'),
                  tint(choice.color),
                  accessibilityLabel(choice.suggested ? `${choice.label}, suggested` : choice.label),
                ]}
              >
                <VStack spacing={2} modifiers={[fullWidth]}>
                  {/* The colour stays in the background: coloured text on its own tint is below 4.5:1. */}
                  {/* The mark stands on the short line: next to the title it would break the word. */}
                  <HStack spacing={3}>
                    {choice.suggested ? (
                      <Image systemName="checkmark" color={colors.label} modifiers={[font({ textStyle: 'caption', weight: 'bold' })]} />
                    ) : null}
                    <Text modifiers={[font({ textStyle: 'caption' }), monospacedDigit(), foregroundStyle(colors.label)]}>{choice.detail}</Text>
                  </HStack>
                  <Text modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' }), foregroundStyle(colors.label)]}>{choice.title}</Text>
                </VStack>
              </Button>
            ))}
          </HStack>
        ))}
      </VStack>
    </Host>
  );
}

/** A text field outside a list. Text goes in as typed: the keyboard must not correct an answer. */
export function AnswerField(props: {
  value: string;
  placeholder: string;
  /** Opens the Japanese keyboard if the person has added one. */
  japanese: boolean;
  testID: string;
  onChange: (text: string) => void;
  onSubmit: () => void;
}) {
  return (
    <TextInput
      testID={props.testID}
      style={styles.answer}
      value={props.value}
      placeholder={props.placeholder}
      placeholderTextColor={colors.placeholder}
      accessibilityLabel={props.placeholder}
      autoFocus
      onFocus={() => openKeyboardIn(props.japanese ? 'ja' : null)}
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      returnKeyType="done"
      submitBehavior="submit"
      onChangeText={props.onChange}
      onSubmitEditing={props.onSubmit}
    />
  );
}

export interface Tool {
  title: string;
  /** Spoken by VoiceOver when the title alone is not clear. */
  label?: string;
  symbol: Symbol;
  testID: string;
  disabled?: boolean;
  onPress: () => void;
}

/** Secondary actions in one line above the main ones. At large text sizes two short titles still fit; more tools show only their symbols. */
export function ToolRow({ tools }: { tools: readonly Tool[] }) {
  const large = useWindowDimensions().fontScale > 1.4;
  const showSymbols = !large || tools.length > 2;
  const showTitles = !large || tools.length <= 2;
  return (
    <Host matchContents={{ vertical: true }}>
      <HStack spacing={8}>
        {tools.map((tool) => (
          <Button
            key={tool.testID}
            testID={tool.testID}
            onPress={tool.onPress}
            modifiers={[buttonStyle('bordered'), controlSize('large'), disabledModifier(tool.disabled ?? false), accessibilityLabel(tool.label ?? tool.title)]}
          >
            <HStack spacing={6} modifiers={[fullWidth]}>
              {showSymbols ? <Image systemName={tool.symbol} modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' })]} /> : null}
              {showTitles ? <Text modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' })]}>{tool.title}</Text> : null}
            </HStack>
          </Button>
        ))}
      </HStack>
    </Host>
  );
}

/** One line of text with a symbol, for example the result of a typed answer. */
export function Banner(props: { text: string; symbol: Symbol; color: ColorValue; testID: string }) {
  return (
    <Host matchContents={{ vertical: true }}>
      <HStack spacing={8} modifiers={[fullWidth, accessibilityElement('combine'), ...identified(props.testID)]}>
        <Image systemName={props.symbol} color={props.color} modifiers={[font({ textStyle: 'body' })]} />
        <Text modifiers={[font({ textStyle: 'subheadline' })]}>{props.text}</Text>
      </HStack>
    </Host>
  );
}

/** A question in words: the main line and a smaller one below it. */
export function PromptText({ title, detail, testID }: { title: string; detail: string; testID: string }) {
  return (
    <Host matchContents={{ vertical: true }}>
      <VStack spacing={4} modifiers={[accessibilityElement('combine'), ...identified(testID)]}>
        <Text modifiers={[font({ textStyle: 'title', weight: 'semibold' }), multilineTextAlignment('center'), fullWidth]}>{title}</Text>
        {detail ? <Text modifiers={[font({ textStyle: 'title3' }), multilineTextAlignment('center'), fullWidth, secondary]}>{detail}</Text> : null}
      </VStack>
    </Host>
  );
}

/** A short explanation above or below other content. */
export function HintLine({ children, testID }: { children: string; testID: string }) {
  return (
    <Host matchContents={{ vertical: true }}>
      <Text modifiers={[multilineTextAlignment('center'), fullWidth, secondary, ...identified(testID)]}>{children}</Text>
    </Host>
  );
}

/** What stands under a picture at the end of a task. */
export function FinishedMessage(props: { title: string; message: string; testID: string }) {
  return (
    <Host matchContents={{ vertical: true }} style={{ alignSelf: 'stretch' }}>
      <VStack spacing={8} modifiers={[padding({ horizontal: 32 }), accessibilityElement('combine'), ...identified(props.testID)]}>
        <Text modifiers={[font({ textStyle: 'title2', weight: 'bold' }), multilineTextAlignment('center'), fullWidth]}>{props.title}</Text>
        <Text modifiers={[font({ textStyle: 'subheadline' }), multilineTextAlignment('center'), fullWidth, secondary]}>{props.message}</Text>
      </VStack>
    </Host>
  );
}

/** A choice between a few short options that are all visible. */
export function SegmentBar(props: { options: readonly string[]; value: string; testID: string; onChange: (value: string) => void }) {
  return (
    <Host matchContents={{ vertical: true }}>
      <Picker
        testID={props.testID}
        selection={props.value}
        onSelectionChange={(value: string) => props.onChange(value)}
        modifiers={[pickerStyle('segmented')]}
      >
        {props.options.map((option) => (
          <Text key={option} modifiers={[tag(option)]}>
            {option}
          </Text>
        ))}
      </Picker>
    </Host>
  );
}

/** A primary button outside a list, for example at the bottom of the study screen. */
export function BottomButton(props: { title: string; testID: string; onPress: () => void }) {
  return (
    <Host matchContents={{ vertical: true }}>
      <PrimaryButton {...props} />
    </Host>
  );
}

const styles = StyleSheet.create({
  answer: {
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 14,
    fontSize: 20,
    textAlign: 'center',
    color: colors.label,
    backgroundColor: colors.field,
  },
});
