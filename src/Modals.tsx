import React, { memo, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { WishSparkleBurst } from './Atmosphere';
import {
  getNoteSprite,
  getNoteVessel,
  listAllNotes,
  listJournal,
  type JournalFilter,
  type Note,
  type Stats,
} from './db';
import { soundscape } from './sound';
import {
  KINDS,
  KIND_LIST,
  MOODS,
  PROMPTS,
  USE_NATIVE,
  VESSELS,
  VESSEL_LIST,
  colors,
  fonts,
  formatAgo,
  formatDate,
  webStyle,
  type NoteKind,
  type SkyMood,
  type VesselId,
} from './theme';

const webNoOutline = webStyle({ outline: 'none', outlineStyle: 'none', outlineWidth: 0 });
const webBackdropBlur = webStyle({
  backdropFilter: 'blur(10px) saturate(1.16)',
  WebkitBackdropFilter: 'blur(10px) saturate(1.16)',
  willChange: 'opacity',
});
const webCardMotion = webStyle({ willChange: 'transform, opacity' });
const webPointer = webStyle({ cursor: 'pointer', touchAction: 'manipulation' });
const webSmooth = webStyle({
  transition:
    'background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, box-shadow 0.2s ease, transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease, filter 0.18s ease',
});
const webScrollFade = webStyle({
  maskImage: 'linear-gradient(to bottom, #000 0%, #000 calc(100% - 14px), rgba(0,0,0,0) 100%)',
  WebkitMaskImage:
    'linear-gradient(to bottom, #000 0%, #000 calc(100% - 14px), rgba(0,0,0,0) 100%)',
});
const webBalance = webStyle({ textWrap: 'balance', userSelect: 'text', WebkitUserSelect: 'text' });
const webPretty = webStyle({ textWrap: 'pretty', userSelect: 'text', WebkitUserSelect: 'text' });

function CloseIcon() {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 6 L18 18 M18 6 L6 18"
        stroke={colors.inkSoft}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function TrashIcon({ color = colors.inkMuted, size = 15 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 7 H20 M9 7 V5 C9 4.45 9.45 4 10 4 H14 C14.55 4 15 4.45 15 5 V7 M6.5 7 L7.4 19 C7.45 19.6 7.95 20 8.55 20 H15.45 C16.05 20 16.55 19.6 16.6 19 L17.5 7 M10 11 V16.2 M14 11 V16.2"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function EditIcon({ color = colors.inkSoft, size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 20 H8.5 L19 9.5 C19.8 8.7 19.8 7.4 19 6.6 L17.4 5 C16.6 4.2 15.3 4.2 14.5 5 L4 15.5 V20 Z M13 6.5 L17.5 11"
        stroke={color}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function PinIcon({ pinned, color, size = 14 }: { pinned: boolean; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 4 H15 L14.2 10 L17.5 13 V14.8 H12.9 V20.5 L12 21.2 L11.1 20.5 V14.8 H6.5 V13 L9.8 10 L9 4 Z"
        fill={pinned ? color : 'none'}
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function SearchIcon({ color = colors.inkMuted, size = 15 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M11 19 A8 8 0 1 1 11 3 A8 8 0 0 1 11 19 Z M20.5 20.5 L16.7 16.7"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

interface AnimatedModalProps {
  visible: boolean;
  onClose: () => void;
  mood?: SkyMood;
  cardStyle?: StyleProp<ViewStyle>;
  avoidKeyboard?: boolean;
  children: React.ReactNode;
}

function AnimatedModal({
  visible,
  onClose,
  mood = 'morning',
  cardStyle,
  avoidKeyboard,
  children,
}: AnimatedModalProps) {
  const [mounted, setMounted] = useState(visible);
  const backdrop = useRef(new Animated.Value(0)).current;
  const card = useRef(new Animated.Value(0)).current;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible]);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      backdrop.stopAnimation();
      card.stopAnimation();
      Animated.parallel([
        Animated.timing(backdrop, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.spring(card, {
          toValue: 1,
          damping: 26,
          stiffness: 290,
          mass: 0.9,
          useNativeDriver: USE_NATIVE,
        }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(backdrop, {
          toValue: 0,
          duration: 155,
          easing: Easing.in(Easing.quad),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(card, {
          toValue: 0,
          duration: 155,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: USE_NATIVE,
        }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, mounted, backdrop, card]);

  if (!mounted) return null;
  const moodMeta = MOODS[mood];

  const content = (
    <View style={styles.overlay} pointerEvents={visible ? 'auto' : 'none'}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.scrim,
          { backgroundColor: moodMeta.scrim },
          webBackdropBlur,
          { opacity: backdrop },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      <Animated.View
        style={[
          styles.card,
          webCardMotion,
          { backgroundColor: moodMeta.cardBg },
          cardStyle,
          {
            opacity: card.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0.92, 1] }),
            transform: [
              { translateY: card.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
              { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.972, 1] }) },
            ],
          },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {avoidKeyboard ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </Modal>
  );
}

/* ── Reusable 12-object watercolor float picker (4 × 3 or 6 × 2 grid) ──── */

interface VesselGridProps {
  selected: VesselId;
  accent: string;
  accentSoft: string;
  compact?: boolean;
  columns?: 4 | 6;
  onPick: (id: VesselId) => void;
}

const VesselTile = memo(function VesselTile({
  id,
  label,
  sprite,
  active,
  accent,
  accentSoft,
  compact,
  cellWidth,
  onPick,
}: {
  id: VesselId;
  label: string;
  sprite: (typeof VESSEL_LIST)[number]['sprite'];
  active: boolean;
  accent: string;
  accentSoft: string;
  compact?: boolean;
  cellWidth: `${number}%`;
  onPick: (id: VesselId) => void;
}) {
  const pop = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    pop.setValue(0.86);
    Animated.spring(pop, {
      toValue: 1,
      speed: 24,
      bounciness: 12,
      useNativeDriver: USE_NATIVE,
    }).start();
    onPick(id);
  };

  const [hovered, setHovered] = useState(false);

  return (
    <View style={[styles.vesselCell, { width: cellWidth }]}>
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Pressable
          onPress={handlePress}
          onHoverIn={() => setHovered(true)}
          onHoverOut={() => setHovered(false)}
          style={[
            styles.vesselTile,
            webPointer,
            compact && styles.vesselTileCompact,
            hovered && !active && styles.vesselTileHover,
            active && { backgroundColor: accentSoft, borderColor: accent },
          ]}
          accessibilityRole="radio"
          accessibilityState={{ selected: active }}
          accessibilityLabel={`Float: ${label}`}
        >
          <Image
            source={sprite}
            style={compact ? styles.vesselSpriteCompact : styles.vesselSprite}
            resizeMode="contain"
          />
          <Text
            style={[styles.vesselLabel, active && { color: colors.ink, fontFamily: fonts.sansSemi }]}
            numberOfLines={1}
          >
            {label}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
});

function VesselGrid({
  selected,
  accent,
  accentSoft,
  compact,
  columns = 4,
  onPick,
}: VesselGridProps) {
  const cellWidth: `${number}%` = columns === 6 ? '16.6667%' : '25%';
  return (
    <View style={styles.vesselGrid}>
      {VESSEL_LIST.map((v) => (
        <VesselTile
          key={v.id}
          id={v.id}
          label={v.label}
          sprite={v.sprite}
          active={v.id === selected}
          accent={accent}
          accentSoft={accentSoft}
          compact={compact}
          cellWidth={cellWidth}
          onPick={onPick}
        />
      ))}
    </View>
  );
}

/* ── View a single floating keepsake ───────────────────────────────────── */

interface NoteModalProps {
  note: Note | null;
  mood?: SkyMood;
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
  onRelease: (note: Note) => void;
  onUnrelease: (note: Note) => Promise<void>;
  onFulfill: (note: Note) => Promise<void>;
  onTogglePin: (note: Note) => Promise<void>;
  onUpdate: (note: Note, title: string, body: string, kind: NoteKind) => Promise<void>;
  onChangeVessel: (note: Note, vessel: VesselId) => Promise<void>;
  onDelete: (note: Note) => Promise<void>;
}

type BreathPhase = 'idle' | 'in' | 'hold' | 'out' | 'done';

const BREATH_LABEL: Record<BreathPhase, string> = {
  idle: '',
  in: 'Inhale slowly…',
  hold: 'Hold gently…',
  out: 'Exhale and soften…',
  done: 'Ready whenever you are.',
};

export function NoteModal({
  note,
  mood = 'morning',
  hasPrev = false,
  hasNext = false,
  onPrev,
  onNext,
  onClose,
  onRelease,
  onUnrelease,
  onFulfill,
  onTogglePin,
  onUpdate,
  onChangeVessel,
  onDelete,
}: NoteModalProps) {
  const [cached, setCached] = useState<Note | null>(note);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pickingFloat, setPickingFloat] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftKind, setDraftKind] = useState<NoteKind>('wish');
  const [focusedField, setFocusedField] = useState<'title' | 'body' | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [breathPhase, setBreathPhase] = useState<BreathPhase>('idle');
  const previewBob = useRef(new Animated.Value(0)).current;
  const swapPop = useRef(new Animated.Value(1)).current;
  const breathAnim = useRef(new Animated.Value(0)).current;
  const breathTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const contentAnim = useRef(new Animated.Value(1)).current;
  const navDirRef = useRef<1 | -1>(1);
  const prevIdRef = useRef<number | null>(null);

  const stopBreath = () => {
    breathTimers.current.forEach(clearTimeout);
    breathTimers.current = [];
    breathAnim.stopAnimation();
    breathAnim.setValue(0);
    setBreathPhase('idle');
  };

  useEffect(() => {
    if (note) setCached(note);
  }, [note]);

  useEffect(() => {
    setConfirmDelete(false);
    setPickingFloat(false);
    setEditing(false);
    stopBreath();
    const curId = note?.id ?? null;
    if (curId !== null && prevIdRef.current !== null && prevIdRef.current !== curId) {
      contentAnim.stopAnimation();
      contentAnim.setValue(0);
      Animated.timing(contentAnim, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }).start();
    } else if (curId === null) {
      contentAnim.setValue(1);
    }
    prevIdRef.current = curId;
    return () => {
      breathTimers.current.forEach(clearTimeout);
      breathTimers.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.id]);

  const goPrev = () => {
    navDirRef.current = -1;
    onPrev?.();
  };
  const goNext = () => {
    navDirRef.current = 1;
    onNext?.();
  };

  // Browse adjacent floating notes via Left / Right arrow keys on web
  const navRef = useRef({ hasPrev, hasNext, onPrev, onNext });
  navRef.current = { hasPrev, hasNext, onPrev, onNext };
  useEffect(() => {
    if (!note || editing || pickingFloat || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && navRef.current.hasPrev) {
        e.preventDefault();
        navDirRef.current = -1;
        navRef.current.onPrev?.();
      } else if (e.key === 'ArrowRight' && navRef.current.hasNext) {
        e.preventDefault();
        navDirRef.current = 1;
        navRef.current.onNext?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [note, editing, pickingFloat]);

  // Gently float the preview sprite while the user reads the note
  useEffect(() => {
    if (!note) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(previewBob, {
          toValue: 1,
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(previewBob, {
          toValue: 0,
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [note, previewBob]);

  const activeNote = note ?? cached;
  if (!activeNote) return null;

  const meta = KINDS[activeNote.kind] ?? KINDS.wish;
  const vessel = getNoteVessel(activeNote);
  const isFulfilled = activeNote.kind === 'wish' && activeNote.fulfilled_at !== null;
  const isReleased = activeNote.released_at !== null;
  const isPinned = !isReleased && Boolean(activeNote.pinned);
  const badgeBg = isFulfilled ? colors.goldSoft : meta.soft;
  const badgeColor = isFulfilled ? colors.gold : meta.color;
  const badgeText = isFulfilled ? '✦ CAME TRUE' : isReleased ? 'LET GO' : meta.label.toUpperCase();

  const startBreath = () => {
    stopBreath();
    setBreathPhase('in');
    soundscape.playBreathCue('in');
    Animated.timing(breathAnim, {
      toValue: 1,
      duration: 4000,
      easing: Easing.inOut(Easing.sin),
      useNativeDriver: USE_NATIVE,
    }).start();
    const t1 = setTimeout(() => setBreathPhase('hold'), 4000);
    const t2 = setTimeout(() => {
      setBreathPhase('out');
      soundscape.playBreathCue('out');
      Animated.timing(breathAnim, {
        toValue: 0,
        duration: 5000,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: USE_NATIVE,
      }).start();
    }, 6800);
    const t3 = setTimeout(() => setBreathPhase('done'), 11800);
    breathTimers.current = [t1, t2, t3];
  };

  const triggerSwapBounce = () => {
    swapPop.setValue(0.65);
    Animated.spring(swapPop, {
      toValue: 1,
      speed: 18,
      bounciness: 12,
      useNativeDriver: USE_NATIVE,
    }).start();
  };

  const handleFulfillPress = async () => {
    setBurstKey((k) => k + 1);
    triggerSwapBounce();
    await onFulfill(activeNote);
  };

  const startEditing = () => {
    stopBreath();
    setDraftTitle(activeNote.title);
    setDraftBody(activeNote.body);
    setDraftKind(activeNote.kind);
    setPickingFloat(false);
    setConfirmDelete(false);
    setEditing(true);
  };

  const editMeta = KINDS[draftKind] ?? KINDS.wish;
  const canSaveEdit = draftTitle.trim().length > 0 && !savingEdit;

  const saveEdit = async () => {
    if (!canSaveEdit) return;
    setSavingEdit(true);
    try {
      await onUpdate(activeNote, draftTitle, draftBody, draftKind);
      setEditing(false);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleEditKeyPress = (e: { nativeEvent: { key?: string; metaKey?: boolean; ctrlKey?: boolean } }) => {
    if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && (e.nativeEvent.metaKey || e.nativeEvent.ctrlKey)) {
      saveEdit();
    }
  };

  return (
    <AnimatedModal visible={Boolean(note)} onClose={onClose} mood={mood} avoidKeyboard>
      <View style={styles.cardTop}>
        <View style={[styles.badge, { backgroundColor: badgeBg }]}>
          <Text style={[styles.badgeText, { color: badgeColor }]}>{badgeText}</Text>
        </View>
        <View style={styles.topActions}>
          {!editing && !isReleased && (
            <Pressable
              testID="pb-icon"
              onPress={() => onTogglePin(activeNote)}
              hitSlop={10}
              style={[
                styles.closeBtn,
                webPointer,
                isPinned && { backgroundColor: colors.goldSoft },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: isPinned }}
              accessibilityLabel={isPinned ? 'Unpin from front wave' : 'Pin to front wave'}
            >
              <PinIcon pinned={isPinned} color={isPinned ? colors.gold : colors.inkSoft} />
            </Pressable>
          )}
          {!editing && (
            <Pressable
              testID="pb-icon"
              onPress={startEditing}
              hitSlop={10}
              style={[styles.closeBtn, webPointer]}
              accessibilityRole="button"
              accessibilityLabel="Edit note"
            >
              <EditIcon />
            </Pressable>
          )}
          <Pressable
            testID="pb-icon"
            onPress={onClose}
            hitSlop={12}
            style={[styles.closeBtn, webPointer]}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <CloseIcon />
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={[styles.modalScroll, { marginHorizontal: -4 }]}
        contentContainerStyle={{ paddingHorizontal: 4 }}
      >
        <View style={styles.heroRow}>
          {!editing && (hasPrev || hasNext) ? (
            <Pressable
              testID={hasPrev ? 'pb-icon' : undefined}
              onPress={goPrev}
              disabled={!hasPrev}
              hitSlop={10}
              style={({ pressed }) => [
                styles.heroNavBtn,
                hasPrev && webPointer,
                !hasPrev && { opacity: 0.22 },
                pressed && hasPrev && styles.btnPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Previous note"
            >
              <Text style={styles.heroNavArrow}>‹</Text>
            </Pressable>
          ) : (
            <View style={styles.heroNavSpacer} />
          )}

          <View style={styles.haloWrap}>
            {breathPhase !== 'idle' && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.breathRing,
                  {
                    opacity: breathAnim.interpolate({ inputRange: [0, 1], outputRange: [0.22, 0.58] }),
                    transform: [
                      { scale: breathAnim.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.22] }) },
                    ],
                  },
                ]}
              />
            )}
            <Pressable
              onPress={() => !isReleased && setPickingFloat((p) => !p)}
              disabled={isReleased}
              style={[styles.spriteHalo, !isReleased && webPointer, { backgroundColor: badgeBg }]}
              accessibilityLabel={isReleased ? vessel.label : 'Change floating object'}
            >
              <WishSparkleBurst trigger={burstKey} />
              <Animated.Image
                source={vessel.sprite}
                style={[
                  styles.bigSprite,
                  {
                    transform: [
                      {
                        translateY: previewBob.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-3.5, 3.5],
                        }),
                      },
                      {
                        rotate: previewBob.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['-2deg', '2deg'],
                        }),
                      },
                      { scale: swapPop },
                    ],
                  },
                ]}
                resizeMode="contain"
              />
            </Pressable>
          </View>

          {!editing && (hasPrev || hasNext) ? (
            <Pressable
              testID={hasNext ? 'pb-icon' : undefined}
              onPress={goNext}
              disabled={!hasNext}
              hitSlop={10}
              style={({ pressed }) => [
                styles.heroNavBtn,
                hasNext && webPointer,
                !hasNext && { opacity: 0.22 },
                pressed && hasNext && styles.btnPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Next note"
            >
              <Text style={styles.heroNavArrow}>›</Text>
            </Pressable>
          ) : (
            <View style={styles.heroNavSpacer} />
          )}
        </View>

        {breathPhase !== 'idle' && (
          <Text style={styles.breathWhisper}>{BREATH_LABEL[breathPhase]}</Text>
        )}

        {!isReleased && (
          <Pressable
            onPress={() => setPickingFloat((p) => !p)}
            hitSlop={8}
            style={[styles.swapChip, webPointer]}
            accessibilityRole="button"
          >
            <Text style={[styles.swapChipText, { color: badgeColor }]}>
              {pickingFloat ? 'Done picking' : `✦ Change float · ${vessel.label}`}
            </Text>
          </Pressable>
        )}

        {pickingFloat && !isReleased && (
          <View style={{ marginBottom: 14 }}>
            <VesselGrid
              selected={vessel.id}
              accent={badgeColor}
              accentSoft={badgeBg}
              compact
              onPick={async (v) => {
                triggerSwapBounce();
                await onChangeVessel(activeNote, v);
                setPickingFloat(false);
              }}
            />
          </View>
        )}

        {editing ? (
          <View style={styles.editWrap}>
            <Text style={[styles.fieldLabel, { marginBottom: 6 }]}>KIND</Text>
            <View style={[styles.kindRow, { marginBottom: 12 }]}>
              {KIND_LIST.map((item) => {
                const active = item.key === draftKind;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setDraftKind(item.key)}
                    style={[
                      styles.kindPillCompact,
                      webPointer,
                      active && { backgroundColor: item.soft, borderColor: item.color },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <View style={[styles.kindDot, { backgroundColor: item.color }]} />
                    <Text style={[styles.kindLabel, active && { color: colors.ink }]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>TITLE</Text>
              {draftTitle.length >= 36 && (
                <Text style={styles.charCount}>{draftTitle.length}/48</Text>
              )}
            </View>
            <TextInput
              value={draftTitle}
              onChangeText={setDraftTitle}
              onFocus={() => setFocusedField('title')}
              onBlur={() => setFocusedField(null)}
              onKeyPress={handleEditKeyPress as never}
              maxLength={48}
              style={[
                styles.input,
                styles.titleInput,
                webNoOutline,
                focusedField === 'title' && {
                  borderColor: editMeta.color,
                  backgroundColor: '#FFFFFF',
                  boxShadow: `0px 0px 0px 3px ${editMeta.soft}`,
                },
              ]}
              accessibilityLabel="Edit title"
            />
            <View style={[styles.fieldHeader, { marginTop: 12 }]}>
              <Text style={styles.fieldLabel}>NOTE (OPTIONAL)</Text>
              {draftBody.length >= 480 && (
                <Text style={styles.charCount}>{draftBody.length}/600</Text>
              )}
            </View>
            <TextInput
              value={draftBody}
              onChangeText={setDraftBody}
              onFocus={() => setFocusedField('body')}
              onBlur={() => setFocusedField(null)}
              onKeyPress={handleEditKeyPress as never}
              multiline
              textAlignVertical="top"
              maxLength={600}
              style={[
                styles.input,
                styles.bodyInput,
                webNoOutline,
                focusedField === 'body' && {
                  borderColor: editMeta.color,
                  backgroundColor: '#FFFFFF',
                  boxShadow: `0px 0px 0px 3px ${editMeta.soft}`,
                },
              ]}
              accessibilityLabel="Edit body"
            />
          </View>
        ) : (
          <Animated.View
            style={{
              opacity: contentAnim.interpolate({ inputRange: [0, 1], outputRange: [0.18, 1] }),
              transform: [
                {
                  translateX: contentAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [navDirRef.current * 14, 0],
                  }),
                },
              ],
            }}
          >
            <Text style={[styles.noteTitle, webBalance]}>{activeNote.title}</Text>
            <Text style={styles.noteDate}>
              {isReleased
                ? `Written ${formatDate(activeNote.created_at)} · Let go ${formatAgo(activeNote.released_at!)}`
                : isFulfilled
                  ? `Wished ${formatDate(activeNote.created_at)} · Came true ${formatAgo(activeNote.fulfilled_at!)}`
                  : `${formatDate(activeNote.created_at)} · ${formatAgo(activeNote.created_at)}`}
            </Text>

            {activeNote.body.trim().length > 0 && (
              <>
                <View style={styles.ornamentRow}>
                  <View style={styles.ornamentLine} />
                  <Text style={[styles.ornamentStar, { color: badgeColor }]}>✦</Text>
                  <View style={styles.ornamentLine} />
                </View>
                <Text style={[styles.noteBody, webPretty]}>{activeNote.body}</Text>
              </>
            )}
          </Animated.View>
        )}
      </ScrollView>

      {editing ? (
        <View style={styles.editActionsRow}>
          <Pressable
            onPress={() => setEditing(false)}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.btnPressed]}
          >
            <Text style={styles.secondaryBtnText}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={saveEdit}
            disabled={!canSaveEdit}
            style={({ pressed }) => [
              styles.primaryBtn,
              webPointer,
              { flex: 1, marginTop: 0, backgroundColor: canSaveEdit ? editMeta.color : colors.line },
              pressed && canSaveEdit && styles.btnPressed,
            ]}
          >
            <Text style={[styles.primaryText, !canSaveEdit && { color: colors.inkMuted }]}>
              {savingEdit ? 'Saving…' : 'Save changes'}
            </Text>
          </Pressable>
        </View>
      ) : isReleased ? (
        <Pressable
          testID="pb-primary"
          onPress={() => {
            onClose();
            onUnrelease(activeNote);
          }}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primaryBtn,
            webPointer,
            { backgroundColor: colors.ink },
            pressed && styles.btnPressed,
          ]}
        >
          <Text style={styles.primaryText}>Bring back to cove</Text>
        </Pressable>
      ) : activeNote.kind === 'worry' ? (
        <>
          <Pressable
            testID="pb-primary"
            onPress={() => {
              stopBreath();
              onClose();
              onRelease(activeNote);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.primaryBtn,
              webPointer,
              { backgroundColor: colors.blue },
              pressed && styles.btnPressed,
            ]}
          >
            <Text style={styles.primaryText}>
              {breathPhase === 'done' ? 'Ready — let it drift away' : 'Let it drift away'}
            </Text>
          </Pressable>
          {!confirmDelete && (
            <Pressable
              onPress={breathPhase === 'idle' || breathPhase === 'done' ? startBreath : stopBreath}
              hitSlop={8}
              style={[styles.subtleBtn, webPointer]}
              accessibilityRole="button"
            >
              <Text style={styles.breathLink}>
                {breathPhase === 'idle'
                  ? 'Take a calm breath first'
                  : breathPhase === 'done'
                    ? 'Take another slow breath'
                    : 'Stop breathing cue'}
              </Text>
            </Pressable>
          )}
        </>
      ) : activeNote.kind === 'wish' && !isFulfilled ? (
        <Pressable
          testID="pb-primary"
          onPress={handleFulfillPress}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primaryBtn,
            webPointer,
            { backgroundColor: colors.gold },
            pressed && styles.btnPressed,
          ]}
        >
          <Text style={styles.primaryText}>✦  It came true!</Text>
        </Pressable>
      ) : (
        <Pressable
          testID="pb-primary"
          onPress={onClose}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primaryBtn,
            webPointer,
            { backgroundColor: colors.ink },
            pressed && styles.btnPressed,
          ]}
        >
          <Text style={styles.primaryText}>Keep floating</Text>
        </Pressable>
      )}

      {confirmDelete ? (
        <View style={styles.confirmRow}>
          <Text style={styles.confirmPrompt}>Delete this note?</Text>
          <View style={styles.confirmActions}>
            <Pressable
              onPress={() => setConfirmDelete(false)}
              style={({ pressed }) => [styles.cancelPill, pressed && styles.btnPressed]}
            >
              <Text style={styles.cancelPillText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                await onDelete(activeNote);
                onClose();
              }}
              style={({ pressed }) => [styles.deletePill, pressed && styles.btnPressed]}
            >
              <Text style={styles.deletePillText}>Delete</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          onPress={() => setConfirmDelete(true)}
          hitSlop={10}
          style={({ pressed }) => [styles.deleteLinkBtn, pressed && { opacity: 0.7 }]}
        >
          <TrashIcon color={colors.danger} size={14} />
          <Text style={styles.deleteLinkText}>Delete note</Text>
        </Pressable>
      )}
    </AnimatedModal>
  );
}

/* ── Compose a new Wish, Joy, or Worry with 12 float options ───────────── */

interface ComposeModalProps {
  visible: boolean;
  mood?: SkyMood;
  onClose: () => void;
  onSave: (
    kind: NoteKind,
    title: string,
    body: string,
    vessel: VesselId,
    releaseNow: boolean
  ) => Promise<void>;
}

export function ComposeModal({ visible, mood = 'morning', onClose, onSave }: ComposeModalProps) {
  const { width, height } = useWindowDimensions();
  const isShort = height < 520;
  const isCompact = isShort || height < 700;
  const isNarrow = width < 420;
  const isShortWide = isShort && width >= 560;
  const [kind, setKind] = useState<NoteKind>('wish');
  const [vessel, setVessel] = useState<VesselId>('bottle');
  const [customVessel, setCustomVessel] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [focusedField, setFocusedField] = useState<'title' | 'body' | null>(null);
  const [promptIdx, setPromptIdx] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setKind('wish');
      setVessel(KINDS.wish.defaultVessel);
      setCustomVessel(false);
      setTitle('');
      setBody('');
      setFocusedField(null);
      setSaving(false);
    }
  }, [visible]);

  const meta = KINDS[kind];
  const vesselMeta = VESSELS[vessel] ?? VESSELS.bottle;
  const canSave = title.trim().length > 0 && !saving;

  const selectKind = (next: NoteKind) => {
    setKind(next);
    if (!customVessel) setVessel(KINDS[next].defaultVessel);
  };

  const sparkPrompt = () => {
    const list = PROMPTS[kind];
    const p = list[promptIdx % list.length];
    setTitle(p.title);
    setBody(p.body);
    setPromptIdx((i) => i + 1);
  };

  const submit = async (releaseNow: boolean) => {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave(kind, title, body, vessel, releaseNow);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleComposeKeyPress = (e: { nativeEvent: { key?: string; metaKey?: boolean; ctrlKey?: boolean } }) => {
    if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && (e.nativeEvent.metaKey || e.nativeEvent.ctrlKey)) {
      submit(false);
    }
  };

  return (
    <AnimatedModal
      visible={visible}
      onClose={onClose}
      mood={mood}
      avoidKeyboard
      cardStyle={[
        styles.composeCard,
        isNarrow && { padding: 18 },
        isShortWide && { maxWidth: 620, padding: 15 },
      ]}
    >
      <View style={[styles.cardTop, (isShort || isCompact) && { marginBottom: 9 }]}>
        <Text style={[styles.modalTitle, isShort && { fontSize: 20 }, isNarrow && { fontSize: 22 }]}>
          Float a thought
        </Text>
        <Pressable
          testID="pb-icon"
          onPress={onClose}
          hitSlop={12}
          style={[styles.closeBtn, webPointer]}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <CloseIcon />
        </Pressable>
      </View>

      <ScrollView
        style={[styles.modalScroll, webScrollFade, { marginHorizontal: -4 }]}
        contentContainerStyle={{ paddingHorizontal: 4, paddingBottom: 14 }}
        showsVerticalScrollIndicator={isShort}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.kindRow, isCompact && { marginBottom: 10 }]}>
          {KIND_LIST.map((item) => {
            const active = item.key === kind;
            return (
              <Pressable
                key={item.key}
                onPress={() => selectKind(item.key)}
                style={[
                  styles.kindPill,
                  isNarrow && styles.kindPillNarrow,
                  webPointer,
                  active && { backgroundColor: item.soft, borderColor: item.color },
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
              >
                <View style={[styles.kindDot, { backgroundColor: item.color }]} />
                <View>
                  <Text style={[styles.kindLabel, active && { color: colors.ink }]}>
                    {item.label}
                  </Text>
                  <Text style={styles.kindSub}>{item.subtitle}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.fieldHeader}>
          <Text style={styles.fieldLabel}>CHOOSE A FLOAT ({VESSEL_LIST.length})</Text>
          <Text style={[styles.selectedFloatName, { color: meta.color }]}>
            {vesselMeta.label}
          </Text>
        </View>
        <VesselGrid
          selected={vessel}
          accent={meta.color}
          accentSoft={meta.soft}
          compact={isCompact}
          columns={isShortWide ? 6 : 4}
          onPick={(id) => {
            setVessel(id);
            setCustomVessel(true);
          }}
        />

        <View style={[styles.fieldHeader, { marginTop: isCompact ? 10 : 14 }]}>
          <View style={styles.fieldLabelRow}>
            <Text style={styles.fieldLabel}>TITLE</Text>
            {title.length >= 36 && <Text style={styles.charCount}>{title.length}/48</Text>}
          </View>
          <Pressable onPress={sparkPrompt} hitSlop={8} style={webPointer}>
            <Text style={[styles.sparkLink, { color: meta.color }]}>✦ Spark an idea</Text>
          </Pressable>
        </View>
        <TextInput
          value={title}
          onChangeText={setTitle}
          onFocus={() => setFocusedField('title')}
          onBlur={() => setFocusedField(null)}
          onKeyPress={handleComposeKeyPress as never}
          placeholder={meta.titleHint}
          placeholderTextColor={colors.inkMuted}
          maxLength={48}
          style={[
            styles.input,
            styles.titleInput,
            webNoOutline,
            focusedField === 'title' && {
              borderColor: meta.color,
              backgroundColor: '#FFFFFF',
              boxShadow: `0px 0px 0px 3px ${meta.soft}`,
            },
          ]}
        />

        <View style={[styles.fieldHeader, { marginTop: isCompact ? 10 : 12 }]}>
          <Text style={styles.fieldLabel}>NOTE (OPTIONAL)</Text>
          {body.length >= 480 && <Text style={styles.charCount}>{body.length}/600</Text>}
        </View>
        <TextInput
          value={body}
          onChangeText={setBody}
          onFocus={() => setFocusedField('body')}
          onBlur={() => setFocusedField(null)}
          onKeyPress={handleComposeKeyPress as never}
          placeholder={meta.bodyHint}
          placeholderTextColor={colors.inkMuted}
          multiline
          textAlignVertical="top"
          maxLength={600}
          style={[
            styles.input,
            styles.bodyInput,
            isCompact && { minHeight: 68 },
            webNoOutline,
            focusedField === 'body' && {
              borderColor: meta.color,
              backgroundColor: '#FFFFFF',
              boxShadow: `0px 0px 0px 3px ${meta.soft}`,
            },
          ]}
        />
      </ScrollView>

      <Pressable
        testID={canSave ? 'pb-primary' : undefined}
        onPress={() => submit(false)}
        disabled={!canSave}
        style={({ pressed }) => [
          styles.primaryBtn,
          styles.primaryBtnRow,
          canSave && webPointer,
          { backgroundColor: canSave ? meta.color : colors.line },
          !canSave && { boxShadow: 'none' },
          pressed && canSave && styles.btnPressed,
        ]}
        accessibilityRole="button"
      >
        <Image
          source={vesselMeta.sprite}
          style={[styles.ctaMiniSprite, !canSave && { opacity: 0.55 }]}
          resizeMode="contain"
        />
        <Text style={[styles.primaryText, !canSave && { color: colors.inkMuted }]}>
          {saving ? 'Launching…' : `Float ${vesselMeta.label.toLowerCase()}`}
        </Text>
      </Pressable>

      {kind === 'worry' && (
        <Pressable
          onPress={() => submit(true)}
          disabled={!canSave}
          hitSlop={10}
          style={styles.subtleBtn}
        >
          <Text
            style={[
              styles.subtleText,
              canSave && { color: colors.blue, fontFamily: fonts.sansSemi },
            ]}
          >
            Or let it drift away straight away →
          </Text>
        </Pressable>
      )}
    </AnimatedModal>
  );
}

/* ── Animated Journal Row with inline two-step delete ──────────────────── */

const JournalRowItem = memo(function JournalRowItem({
  item,
  confirming,
  onSelect,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  item: Note;
  confirming: boolean;
  onSelect: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => Promise<void>;
}) {
  const exit = useRef(new Animated.Value(0)).current;
  const [removing, setRemoving] = useState(false);
  const [hovered, setHovered] = useState(false);

  const handleConfirm = () => {
    if (removing) return;
    setRemoving(true);
    Animated.timing(exit, {
      toValue: 1,
      duration: 200,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start(() => {
      onConfirmDelete();
    });
  };

  const meta = KINDS[item.kind] ?? KINDS.wish;
  const fulfilled = item.kind === 'wish' && item.fulfilled_at !== null;

  return (
    <Animated.View
      style={{
        opacity: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
        transform: [
          {
            translateX: exit.interpolate({ inputRange: [0, 1], outputRange: [0, -48] }),
          },
          {
            scaleY: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0.72] }),
          },
        ],
      }}
    >
      <View
        style={[
          styles.journalRow,
          hovered && !confirming && styles.journalRowHover,
          confirming && styles.journalRowDanger,
        ]}
      >
        <Pressable
          onPress={onSelect}
          onHoverIn={() => setHovered(true)}
          onHoverOut={() => setHovered(false)}
          disabled={confirming || removing}
          style={({ pressed }) => [styles.journalRowMain, webPointer, pressed && { opacity: 0.76 }]}
          accessibilityRole="button"
        >
          <View
            style={[
              styles.rowThumb,
              { backgroundColor: fulfilled ? colors.goldSoft : meta.soft },
            ]}
          >
            <Image source={getNoteSprite(item)} style={styles.rowSprite} resizeMode="contain" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.rowTitleLine}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.title}
              </Text>
              {!confirming && <Text style={styles.rowDate}>{formatDate(item.created_at)}</Text>}
            </View>
            <View style={styles.rowSubLine}>
              {!confirming && item.released_at === null && Boolean(item.pinned) && (
                <View style={{ flexShrink: 0 }}>
                  <PinIcon pinned color={colors.gold} size={11} />
                </View>
              )}
              {!confirming && fulfilled && (
                <Text style={styles.rowBadgeGold} numberOfLines={1}>
                  ✦ Came true
                </Text>
              )}
              {!confirming && !fulfilled && item.released_at !== null && (
                <Text style={styles.rowBadgeMuted} numberOfLines={1}>
                  Let go
                </Text>
              )}
              <Text style={styles.rowBody} numberOfLines={1}>
                {confirming
                  ? 'Remove from journal?'
                  : item.body.trim().length > 0
                    ? item.body
                    : `${meta.label} · ${getNoteVessel(item).label}`}
              </Text>
            </View>
          </View>
        </Pressable>

        {confirming ? (
          <View style={styles.rowConfirmBtns}>
            <Pressable
              onPress={onCancelDelete}
              style={({ pressed }) => [styles.cancelPill, pressed && styles.btnPressed]}
            >
              <Text style={styles.cancelPillText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleConfirm}
              disabled={removing}
              style={({ pressed }) => [styles.deletePill, pressed && styles.btnPressed]}
              accessibilityLabel={`Confirm delete ${item.title}`}
            >
              <Text style={styles.deletePillText}>Delete</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            testID="pb-trash"
            onPress={onAskDelete}
            hitSlop={8}
            style={({ pressed }) => [styles.rowTrashBtn, webPointer, pressed && { opacity: 0.65 }]}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${item.title}`}
          >
            <TrashIcon color={colors.inkMuted} size={15} />
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
});

/* ── Shoreline Journal (all SQLite notes) ──────────────────────────────── */

const TABS: { key: JournalFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'wish', label: 'Wishes' },
  { key: 'joy', label: 'Joys' },
  { key: 'worry', label: 'Worries' },
  { key: 'released', label: 'Let go' },
];

interface JournalModalProps {
  visible: boolean;
  mood?: SkyMood;
  stats: Stats;
  version: number;
  undoNote: Note | null;
  onUndo: () => Promise<void>;
  onClose: () => void;
  onSelect: (note: Note) => void;
  onDelete: (note: Note) => Promise<void>;
  onClearReleased: () => Promise<void>;
}

export function JournalModal({
  visible,
  mood = 'morning',
  stats,
  version,
  undoNote,
  onUndo,
  onClose,
  onSelect,
  onDelete,
  onClearReleased,
}: JournalModalProps) {
  const { width } = useWindowDimensions();
  const isNarrow = width < 460;
  const [tab, setTab] = useState<JournalFilter>('all');
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [oldestFirst, setOldestFirst] = useState(false);
  const [rows, setRows] = useState<Note[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [exported, setExported] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!visible) {
      setConfirmId(null);
      setConfirmClear(false);
      setQuery('');
      setSearchFocused(false);
      setTab('all');
      setOldestFirst(false);
      setExported(false);
      return;
    }
    let alive = true;
    listJournal(tab, query, oldestFirst).then((data) => {
      if (alive) {
        setRows(data);
        setLoaded(true);
      }
    });
    return () => {
      alive = false;
    };
  }, [visible, tab, query, oldestFirst, version]);

  const handleExport = async () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const all = await listAllNotes();
    const lines: string[] = ['Paperboat — Shoreline Journal', `Exported ${new Date().toLocaleDateString()}`, ''];
    for (const n of all) {
      const status = n.fulfilled_at ? ' · Came true' : n.released_at ? ' · Let go' : n.pinned ? ' · Pinned' : '';
      lines.push(`[${(KINDS[n.kind]?.label ?? n.kind).toUpperCase()}${status}] ${n.title}`);
      lines.push(`${formatDate(n.created_at)} · ${getNoteVessel(n).label}`);
      if (n.body.trim()) lines.push(n.body.trim());
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paperboat-journal-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExported(true);
    setTimeout(() => setExported(false), 2400);
  };

  const tabCounts: Record<JournalFilter, number> = {
    all: stats.total,
    wish: stats.wishes,
    joy: stats.joys,
    worry: stats.worries,
    released: stats.released,
  };

  const switchTab = (next: JournalFilter) => {
    setTab(next);
    setConfirmId(null);
    setConfirmClear(false);
  };

  return (
    <AnimatedModal
      visible={visible}
      onClose={onClose}
      mood={mood}
      cardStyle={[styles.journalCard, isNarrow && { padding: 18 }]}
    >
      <View style={styles.cardTop}>
        <Text
          style={[
            styles.modalTitle,
            isNarrow && { fontSize: width < 380 ? 19.5 : 21 },
            { flex: 1, paddingRight: 8 },
          ]}
          numberOfLines={1}
        >
          Shoreline journal
        </Text>
        <View style={styles.topActions}>
          {stats.total > 1 && (
            <Pressable
              testID="pb-icon"
              onPress={() => setOldestFirst((v) => !v)}
              hitSlop={8}
              style={[styles.sortPill, width < 380 && { paddingHorizontal: 8 }, webPointer]}
              accessibilityRole="button"
              accessibilityLabel={oldestFirst ? 'Sort newest first' : 'Sort oldest first'}
            >
              <Text style={styles.sortPillText}>
                {oldestFirst
                  ? width < 380
                    ? '↑ Old'
                    : '↑ Oldest'
                  : width < 380
                    ? '↓ New'
                    : '↓ Newest'}
              </Text>
            </Pressable>
          )}
          <Pressable
            testID="pb-icon"
            onPress={onClose}
            hitSlop={12}
            style={[styles.closeBtn, webPointer]}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <CloseIcon />
          </Pressable>
        </View>
      </View>
      <Text
        style={[
          styles.journalStats,
          { lineHeight: 19, paddingBottom: 2, marginTop: -4, marginBottom: 8, flexShrink: 0 },
        ]}
      >
        {stats.active} adrift · {stats.fulfilled} came true · {stats.released} let go
      </Text>

      <View
        style={[
          styles.searchWrap,
          searchFocused && {
            borderColor: colors.teal,
            boxShadow: `0px 0px 0px 3px ${colors.tealSoft}`,
          },
        ]}
      >
        <SearchIcon color={searchFocused ? colors.teal : colors.inkMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          placeholder="Search notes…"
          placeholderTextColor={colors.inkMuted}
          style={[styles.searchInput, webNoOutline]}
          accessibilityLabel="Search journal notes"
        />
        {query.length > 0 && (
          <Pressable
            onPress={() => setQuery('')}
            hitSlop={8}
            accessibilityLabel="Clear search"
            style={styles.searchClear}
          >
            <Text style={styles.searchClearText}>×</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.tabsRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabsScroll}
          contentContainerStyle={[styles.tabs, isNarrow && styles.tabsNarrow]}
        >
          {TABS.map((t) => {
            const active = t.key === tab;
            const count = tabCounts[t.key];
            return (
              <Pressable
                key={t.key}
                testID={active ? undefined : 'pb-tab'}
                onPress={() => switchTab(t.key)}
                style={[
                  styles.tabPill,
                  isNarrow && styles.tabPillNarrow,
                  webPointer,
                  active && styles.tabPillActive,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[
                    styles.tabText,
                    isNarrow && styles.tabTextNarrow,
                    active && styles.tabTextActive,
                  ]}
                >
                  {t.label}
                  {count > 0 ? ` ${count}` : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {tab === 'released' && rows.length > 0 && (
          <Pressable
            onPress={async () => {
              if (!confirmClear) {
                setConfirmClear(true);
                return;
              }
              setConfirmClear(false);
              await onClearReleased();
            }}
            style={({ pressed }) => [
              styles.clearBtn,
              confirmClear && styles.clearBtnDanger,
              pressed && styles.btnPressed,
            ]}
          >
            <Text style={[styles.clearBtnText, confirmClear && { color: '#FFFFFF' }]}>
              {confirmClear ? `Clear (${rows.length})?` : 'Clear all'}
            </Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        style={webScrollFade}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.rowList, { paddingBottom: 14 }]}
      >
        {loaded && rows.length === 0 ? (
          <Text style={styles.emptyJournal}>
            {query.trim().length > 0
              ? `No notes matching “${query.trim()}”.`
              : 'Nothing tucked into this shelf yet.'}
          </Text>
        ) : (
          rows.map((item) => (
            <JournalRowItem
              key={item.id}
              item={item}
              confirming={confirmId === item.id}
              onSelect={() => onSelect(item)}
              onAskDelete={() => {
                setConfirmId(item.id);
                setConfirmClear(false);
              }}
              onCancelDelete={() => setConfirmId(null)}
              onConfirmDelete={async () => {
                setConfirmId(null);
                await onDelete(item);
              }}
            />
          ))
        )}
      </ScrollView>

      {undoNote ? (
        <View style={styles.undoBar}>
          <Text style={styles.undoText} numberOfLines={1}>
            Deleted “{undoNote.title}”
          </Text>
          <Pressable
            onPress={onUndo}
            style={({ pressed }) => [styles.undoBtn, pressed && styles.btnPressed]}
          >
            <Text style={styles.undoBtnText}>Undo</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.footRow}>
          <Text style={styles.sqliteFoot}>Saved privately on-device · paperboat.db</Text>
          {Platform.OS === 'web' && stats.total > 0 && (
            <Pressable
              onPress={handleExport}
              hitSlop={8}
              style={webPointer}
              accessibilityRole="button"
              accessibilityLabel="Export journal as text file"
            >
              <Text style={styles.exportLink}>{exported ? '✓ Exported' : 'Export .txt'}</Text>
            </Pressable>
          )}
        </View>
      )}
    </AnimatedModal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  scrim: {
    backgroundColor: colors.scrim,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '92%',
    backgroundColor: colors.cream,
    borderRadius: 28,
    padding: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    boxShadow:
      '0px 0px 0px 1px rgba(24, 48, 70, 0.06), 0px 4px 14px rgba(14, 42, 62, 0.09), 0px 28px 68px rgba(10, 32, 50, 0.30), inset 0px 1px 0px rgba(255, 255, 255, 0.92)',
  },
  composeCard: {
    maxWidth: 468,
  },
  journalCard: {
    maxWidth: 500,
    height: '82%',
  },
  modalScroll: {
    flexShrink: 1,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontFamily: fonts.serifSemi,
    fontSize: 24,
    color: colors.ink,
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(24, 48, 70, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    ...webSmooth,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontFamily: fonts.sansSemi,
    fontSize: 11,
    letterSpacing: 1,
  },
  spriteHalo: {
    width: 108,
    height: 108,
    borderRadius: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigSprite: {
    width: 84,
    height: 84,
  },
  swapChip: {
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(24, 48, 70, 0.055)',
    marginBottom: 12,
    ...webSmooth,
  },
  swapChipText: {
    fontFamily: fonts.sansSemi,
    fontSize: 11.5,
  },
  noteTitle: {
    fontFamily: fonts.serifSemi,
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.35,
    color: colors.ink,
    textAlign: 'center',
    maxWidth: 324,
    alignSelf: 'center',
  },
  noteDate: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.inkMuted,
    textAlign: 'center',
    marginTop: 3,
    marginBottom: 10,
  },
  noteBody: {
    fontFamily: fonts.serif,
    fontSize: 16.5,
    lineHeight: 26,
    color: colors.inkSoft,
    textAlign: 'center',
    maxWidth: 356,
    alignSelf: 'center',
    paddingBottom: 6,
  },
  kindRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  kindPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 16,
    backgroundColor: colors.creamSoft,
    borderWidth: 1.5,
    borderColor: 'transparent',
    ...webSmooth,
  },
  kindDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  kindLabel: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.inkSoft,
  },
  kindSub: {
    fontFamily: fonts.sans,
    fontSize: 9.5,
    color: colors.inkMuted,
  },
  vesselGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -3.5,
  },
  vesselCell: {
    padding: 3.5,
  },
  vesselTile: {
    alignItems: 'center',
    justifyContent: 'center',
    ...webSmooth,
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 15,
    backgroundColor: colors.creamSoft,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  vesselTileCompact: {
    paddingVertical: 5,
    borderRadius: 12,
  },
  vesselSprite: {
    width: 42,
    height: 42,
    marginBottom: 2,
  },
  vesselSpriteCompact: {
    width: 34,
    height: 34,
    marginBottom: 1,
  },
  vesselLabel: {
    fontFamily: fonts.sansMed,
    fontSize: 10.5,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  fieldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  fieldLabel: {
    fontFamily: fonts.sansSemi,
    fontSize: 10.5,
    letterSpacing: 1.05,
    color: colors.inkMuted,
  },
  selectedFloatName: {
    fontFamily: fonts.sansSemi,
    fontSize: 11.5,
  },
  sparkLink: {
    fontFamily: fonts.sansSemi,
    fontSize: 11.5,
  },
  input: {
    backgroundColor: colors.creamSoft,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    paddingHorizontal: 13,
    color: colors.ink,
    ...webSmooth,
  },
  titleInput: {
    fontFamily: fonts.serifMed,
    fontSize: 17,
    height: 44,
  },
  bodyInput: {
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 21,
    minHeight: 82,
    paddingTop: 10,
    paddingBottom: 10,
  },
  primaryBtn: {
    marginTop: 14,
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 8px 20px rgba(24, 48, 70, 0.16), inset 0px 1px 0px rgba(255, 255, 255, 0.28)',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
    ...webSmooth,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  primaryText: {
    fontFamily: fonts.sansSemi,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  subtleBtn: {
    alignSelf: 'center',
    marginTop: 10,
    paddingVertical: 3,
  },
  subtleText: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.inkMuted,
  },
  deleteLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'center',
    marginTop: 12,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 999,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  deleteLinkText: {
    fontFamily: fonts.sansMed,
    fontSize: 12.5,
    color: colors.danger,
  },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#FBEAE7',
    borderWidth: 1,
    borderColor: '#F1C5BE',
  },
  confirmPrompt: {
    fontFamily: fonts.sansSemi,
    fontSize: 12.5,
    color: colors.danger,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 6,
  },
  cancelPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
  },
  cancelPillText: {
    fontFamily: fonts.sansMed,
    fontSize: 12,
    color: colors.inkSoft,
  },
  deletePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.danger,
  },
  deletePillText: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: '#FFFFFF',
  },
  journalStats: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.inkSoft,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  tabsScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  tabs: {
    gap: 7,
  },
  tabPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.creamSoft,
    ...webSmooth,
  },
  tabPillActive: {
    backgroundColor: colors.ink,
  },
  tabText: {
    fontFamily: fonts.sansMed,
    fontSize: 12.5,
    color: colors.inkSoft,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  clearBtn: {
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FBEAE7',
  },
  clearBtnDanger: {
    backgroundColor: colors.danger,
  },
  clearBtnText: {
    fontFamily: fonts.sansSemi,
    fontSize: 11.5,
    color: colors.danger,
  },
  rowList: {
    gap: 9,
    paddingBottom: 8,
  },
  journalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    paddingRight: 9,
    borderRadius: 17,
    backgroundColor: colors.creamSoft,
    borderWidth: 1,
    borderColor: 'transparent',
    ...webSmooth,
  },
  journalRowDanger: {
    backgroundColor: '#FBEAE7',
    borderColor: '#F1C5BE',
  },
  journalRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minWidth: 0,
  },
  rowThumb: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowSprite: {
    width: 36,
    height: 36,
  },
  rowTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowTitle: {
    flex: 1,
    fontFamily: fonts.serifMed,
    fontSize: 16,
    color: colors.ink,
  },
  rowDate: {
    fontFamily: fonts.sans,
    fontSize: 11.5,
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.inkSoft,
  },
  rowTrashBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
    opacity: 0.72,
    ...webSmooth,
  },
  rowConfirmBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginLeft: 8,
  },
  emptyJournal: {
    fontFamily: fonts.serifItalic,
    fontSize: 16,
    color: colors.inkMuted,
    textAlign: 'center',
    marginTop: 48,
  },
  sqliteFoot: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: colors.inkMuted,
  },
  undoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 10,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: colors.ink,
  },
  undoText: {
    flex: 1,
    fontFamily: fonts.sansMed,
    fontSize: 12.5,
    color: '#FFFBF3',
  },
  undoBtn: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.gold,
  },
  undoBtnText: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: '#FFFFFF',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editWrap: {
    marginBottom: 8,
  },
  editActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  secondaryBtn: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 49, 68, 0.08)',
  },
  secondaryBtnText: {
    fontFamily: fonts.sansSemi,
    fontSize: 14,
    color: colors.inkSoft,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 10,
    ...webSmooth,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 13.5,
    color: colors.ink,
    paddingVertical: 0,
  },
  searchClear: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 49, 68, 0.08)',
  },
  searchClearText: {
    fontFamily: fonts.sansSemi,
    fontSize: 15,
    lineHeight: 17,
    color: colors.inkSoft,
  },
  vesselTileHover: {
    backgroundColor: '#EFE6D4',
  },
  kindPillCompact: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 13,
    backgroundColor: colors.creamSoft,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  charCount: {
    fontFamily: fonts.sans,
    fontSize: 10.5,
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  primaryBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ctaMiniSprite: {
    width: 22,
    height: 22,
  },
  ornamentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 12,
  },
  ornamentLine: {
    width: 34,
    height: 1,
    backgroundColor: colors.line,
  },
  ornamentStar: {
    fontSize: 10,
    opacity: 0.72,
  },
  journalRowHover: {
    backgroundColor: '#EFE6D5',
    borderColor: '#E5DAC5',
  },
  rowBadgeGold: {
    flexShrink: 0,
    fontFamily: fonts.sansSemi,
    fontSize: 10,
    color: colors.gold,
    backgroundColor: colors.goldSoft,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
    overflow: 'hidden',
    ...(Platform.OS === 'web' ? ({ whiteSpace: 'nowrap' } as object) : {}),
  },
  rowBadgeMuted: {
    flexShrink: 0,
    fontFamily: fonts.sansMed,
    fontSize: 10,
    color: colors.inkMuted,
    backgroundColor: 'rgba(24, 48, 70, 0.07)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
    overflow: 'hidden',
    ...(Platform.OS === 'web' ? ({ whiteSpace: 'nowrap' } as object) : {}),
  },
  rowSubLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
    minWidth: 0,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -6,
    marginBottom: 0,
  },
  haloWrap: {
    width: 136,
    height: 134,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breathRing: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: 'rgba(75, 109, 163, 0.22)',
    borderWidth: 1.5,
    borderColor: 'rgba(75, 109, 163, 0.42)',
  },
  breathWhisper: {
    fontFamily: fonts.serifItalic,
    fontSize: 14,
    color: colors.blue,
    textAlign: 'center',
    marginBottom: 8,
  },
  breathLink: {
    fontFamily: fonts.sansMed,
    fontSize: 12.5,
    color: colors.blue,
    opacity: 0.85,
  },
  heroNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(24, 48, 70, 0.055)',
    alignItems: 'center',
    justifyContent: 'center',
    ...webSmooth,
  },
  heroNavSpacer: {
    width: 34,
    height: 34,
  },
  heroNavArrow: {
    fontFamily: fonts.sansMed,
    fontSize: 22,
    lineHeight: 24,
    color: colors.inkSoft,
    marginTop: -1,
  },
  kindPillNarrow: {
    gap: 5,
    paddingHorizontal: 5,
    paddingVertical: 8,
    borderRadius: 13,
  },
  sortPill: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(24, 48, 70, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    ...webSmooth,
  },
  sortPillText: {
    fontFamily: fonts.sansMed,
    fontSize: 11.5,
    color: colors.inkSoft,
  },
  tabsNarrow: {
    gap: 4.5,
  },
  tabPillNarrow: {
    paddingHorizontal: 8.5,
    paddingVertical: 6,
  },
  tabTextNarrow: {
    fontSize: 11,
  },
  footRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(24, 48, 70, 0.06)',
  },
  exportLink: {
    fontFamily: fonts.sansSemi,
    fontSize: 11,
    color: colors.teal,
  },
});
