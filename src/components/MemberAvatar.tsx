import { ThemeView, ThemeText } from "@/components/ThemedPrimitives";
import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
export default function MemberAvatar({
  name,
  uri,
}: {
  name: string;
  uri?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  return (
    <ThemeView
      style={{
        width: 42,
        height: 42,
        borderRadius: 21,
        overflow: "hidden",
        backgroundColor: "#DCEAF1",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {uri && !failed ? (
        <Image
          source={{ uri }}
          onError={() => setFailed(true)}
          style={{ width: 42, height: 42 }}
        />
      ) : (
        <ThemeText style={{ color: "#02457A", fontFamily: "Poppins_600SemiBold" }}>
          {name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((x) => x[0]?.toUpperCase())
            .join("") || "?"}
        </ThemeText>
      )}
    </ThemeView>
  );
}
