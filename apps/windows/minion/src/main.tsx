import React, { useState, useEffect, memo } from "react";
import {
  registerRootComponent,
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  VirtualizedList,
} from "minion-js";
import { palette, subtitles } from "./data";
const Row = memo(({ i, p }: { i: number; p: number }) => {
  const small = p === 5,
    photo = p === 3,
    d = small ? 32 : 48;
  const text = { fontFamily: "Segoe UI", color: "#19232d" };
  return (
    <View
      style={{
        height: small ? 48 : photo ? 88 : 72,
        flexDirection: "row",
        paddingHorizontal: 16,
        alignItems: "center",
      }}
    >
      {photo ? (
        <Image
          source={"asset:///img_" + (i % 24) + ".jpg"}
          style={{ width: 96, height: 72, borderRadius: 8 }}
        />
      ) : (
        <View
          style={{
            width: d,
            height: d,
            borderRadius: small ? 8 : 24,
            backgroundColor: palette[i % 24],
          }}
        />
      )}
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text
          style={{
            ...text,
            fontWeight: photo ? 400 : 700,
            fontSize: small ? 15 : 16,
          }}
        >
          {(photo ? "Photo #" : small ? "Row " : "Item #") + i}
        </Text>
        {!photo && (
          <Text
            style={{ ...text, fontSize: small ? 12 : 14, color: "#5b6672" }}
          >
            {subtitles[i % 5]}
          </Text>
        )}
      </View>
      {p === 1 && (
        <Text style={{ ...text, fontSize: 14 }}>
          {String((i * 7919) % 10000)}
        </Text>
      )}
    </View>
  );
});
function List({ photo, moving }: { photo: boolean; moving: boolean }) {
  const keys = React.useMemo(
    () => Array.from({ length: photo ? 300 : 1000 }, (_, i) => i),
    [photo],
  );
  const renderItem = React.useCallback(
    (i: number) => <Row i={i} p={photo ? 3 : 1} />,
    [photo],
  );
  return (
    <ScrollView
      style={{ flex: 1 }}
      scrollTo={
        moving ? { offset: 7200, duration: 4000, easing: "linear" } : undefined
      }
    >
      <VirtualizedList
        itemKeys={keys}
        itemSize={photo ? 88 : 72}
        renderItem={renderItem}
      />
    </ScrollView>
  );
}
function App() {
  const [p, go] = useState(0),
    [t, set] = useState(0);
  useEffect(() => {
    if (p !== 8) return;
    const start = performance.now();
    let id: number;
    function tick() {
      const seconds = (performance.now() - start) / 1000;
      set(seconds);
      if (seconds < 4) id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [p]);
  return (
    <View style={{ flex: 1, backgroundColor: "#ffffff", overflow: "hidden" }}>
      {p >= 1 && p <= 4 && <List photo={p >= 3} moving={p === 2 || p === 4} />}
      {p === 5 && (
        <ScrollView>
          {Array.from({ length: 600 }, (_, i) => (
            <Row key={i} p={5} i={i} />
          ))}
        </ScrollView>
      )}
      {(p === 6 || p === 7) && (
        <View
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <Text
            style={{ fontFamily: "Segoe UI", fontSize: 32, color: "#19232d" }}
          >
            {"Count " + (p - 6)}
          </Text>
        </View>
      )}
      {p === 8 &&
        Array.from({ length: 300 }, (_, i) => (
          <View
            key={i}
            style={{
              position: "absolute",
              left:
                (0.5 + 0.45 * Math.sin(t * (0.5 + (i % 7) * 0.15) + i)) * 940,
              top:
                (0.5 + 0.45 * Math.cos(t * (0.4 + (i % 5) * 0.2) + i * 1.3)) *
                620,
              width: 20,
              height: 20,
              borderRadius: 4,
              backgroundColor: palette[i % 24],
            }}
          />
        ))}
      <View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 12,
          height: 12,
          backgroundColor: palette[p],
        }}
      />
      {p === 0
        ? [1, 3, 5, 6, 8].map((id, i) => (
            <Pressable
              key={id}
              style={{
                position: "absolute",
                left: i * 192,
                top: 0,
                bottom: 0,
                width: 192,
              }}
              onPress={() => go(id)}
            />
          ))
        : [1, 3, 6].includes(p) && (
            <Pressable
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 0,
                bottom: 0,
              }}
              onPress={() => go(p + 1)}
            />
          )}
    </View>
  );
}
registerRootComponent(App);
