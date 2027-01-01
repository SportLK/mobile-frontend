import React, { useEffect, useRef } from 'react';
import {
  Animated,
  BackHandler,
  Dimensions,
  PanResponder,  ViewStyle,
} from 'react-native';
import { themedStyles, useColors } from '../theme/theme';

interface SwipeBackScreenProps {
  onBack: () => void;
  children: React.ReactNode;
  backgroundColor?: string;
  enabled?: boolean;
  style?: ViewStyle;
}

const SCREEN_WIDTH = Dimensions.get('window').width;
const EDGE_HIT_WIDTH = 44;
const DISMISS_DISTANCE = 95;
const DISMISS_VELOCITY = 0.45;

/**
 * Full-screen container that slides in like a native stack route and supports:
 * - Left-edge swipe-right gesture to go back (iOS & Android style)
 * - Android hardware / gesture Back button via BackHandler
 */
export default function SwipeBackScreen({
  onBack,
  children,
  backgroundColor,
  enabled = true,
  style,
}: SwipeBackScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const translateX = useRef(new Animated.Value(SCREEN_WIDTH * 0.25)).current;
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    Animated.timing(translateX, {
      toValue: 0,
      duration: 210,
      useNativeDriver: true,
    }).start();
  }, [translateX]);

  useEffect(() => {
    if (!enabled) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBackRef.current();
      return true;
    });
    return () => sub.remove();
  }, [enabled]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        if (!enabled) return false;
        const startedAtLeftEdge = evt.nativeEvent.pageX <= EDGE_HIT_WIDTH;
        const isHorizontalRightSwipe =
          gestureState.dx > 12 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.4;
        return startedAtLeftEdge && isHorizontalRightSwipe;
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dx > 0) {
          translateX.setValue(gestureState.dx);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx > DISMISS_DISTANCE || gestureState.vx > DISMISS_VELOCITY) {
          Animated.timing(translateX, {
            toValue: SCREEN_WIDTH,
            duration: 160,
            useNativeDriver: true,
          }).start(() => {
            onBackRef.current();
          });
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 4,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.container,
        { backgroundColor, transform: [{ translateX }] },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

const useStyles = themedStyles((c) => ({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 50,
    elevation: 16,
  },
}));
