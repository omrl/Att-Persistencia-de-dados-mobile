import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as SQLite from "expo-sqlite";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View
} from "react-native";

const THEME_STORAGE_KEY = "@my_location:dark_mode";
const DATABASE_NAME = "my_location.db";

export default function App() {
  const [db, setDb] = useState(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [locations, setLocations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCapturing, setIsCapturing] = useState(false);

  const colors = useMemo(() => getColors(isDarkMode), [isDarkMode]);

  const loadLocations = useCallback(async (database) => {
    const rows = await database.getAllAsync(
      "SELECT id, latitude, longitude, accuracy, created_at FROM locations ORDER BY id DESC"
    );
    setLocations(rows);
  }, []);

  useEffect(() => {
    async function initializeApp() {
      try {
        const database = await SQLite.openDatabaseAsync(DATABASE_NAME);
        await database.execAsync(`
          CREATE TABLE IF NOT EXISTS locations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            accuracy REAL,
            created_at TEXT NOT NULL
          );
        `);

        const storedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        setIsDarkMode(storedTheme === "true");
        setDb(database);
        await loadLocations(database);
      } catch (error) {
        Alert.alert("Erro", "Nao foi possivel iniciar os dados do aplicativo.");
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    }

    initializeApp();
  }, [loadLocations]);

  async function toggleTheme(value) {
    setIsDarkMode(value);
    await AsyncStorage.setItem(THEME_STORAGE_KEY, String(value));
  }

  async function captureCurrentLocation() {
    if (!db || isCapturing) {
      return;
    }

    try {
      setIsCapturing(true);
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Permissao negada",
          "Autorize o acesso a localizacao para capturar suas coordenadas."
        );
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High
      });

      const { latitude, longitude, accuracy } = currentLocation.coords;
      const createdAt = new Date().toISOString();

      await db.runAsync(
        "INSERT INTO locations (latitude, longitude, accuracy, created_at) VALUES (?, ?, ?, ?)",
        [latitude, longitude, accuracy, createdAt]
      );

      await loadLocations(db);
    } catch (error) {
      Alert.alert("Erro", "Nao foi possivel capturar a localizacao atual.");
      console.error(error);
    } finally {
      setIsCapturing(false);
    }
  }

  function renderLocation({ item }) {
    return (
      <View style={[styles.locationItem, { backgroundColor: colors.surface }]}>
        <Text style={[styles.locationTitle, { color: colors.text }]}>
          Localizacao #{item.id}
        </Text>
        <Text style={[styles.locationText, { color: colors.secondaryText }]}>
          Latitude: {Number(item.latitude).toFixed(6)}
        </Text>
        <Text style={[styles.locationText, { color: colors.secondaryText }]}>
          Longitude: {Number(item.longitude).toFixed(6)}
        </Text>
        <Text style={[styles.locationText, { color: colors.secondaryText }]}>
          Precisao: {item.accuracy ? `${Number(item.accuracy).toFixed(1)}m` : "N/A"}
        </Text>
        <Text style={[styles.dateText, { color: colors.mutedText }]}>
          {formatDate(item.created_at)}
        </Text>
      </View>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>My Location</Text>
          <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
            Localizacoes salvas: {locations.length}
          </Text>
        </View>

        <View style={styles.themeControl}>
          <Text style={[styles.themeText, { color: colors.secondaryText }]}>Dark</Text>
          <Switch
            onValueChange={toggleTheme}
            value={isDarkMode}
            thumbColor={isDarkMode ? colors.primary : "#f4f3f4"}
            trackColor={{ false: "#c7ced8", true: "#516787" }}
          />
        </View>
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        disabled={isCapturing}
        onPress={captureCurrentLocation}
        style={[
          styles.captureButton,
          { backgroundColor: isCapturing ? colors.disabled : colors.primary }
        ]}
      >
        {isCapturing ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.captureButtonText}>Capturar localizacao atual</Text>
        )}
      </TouchableOpacity>

      <FlatList
        contentContainerStyle={locations.length === 0 ? styles.emptyList : styles.list}
        data={locations}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            Nenhuma localizacao salva ainda.
          </Text>
        }
        renderItem={renderLocation}
      />
    </SafeAreaView>
  );
}

function getColors(isDarkMode) {
  if (isDarkMode) {
    return {
      background: "#101418",
      surface: "#1b232c",
      text: "#f4f7fb",
      secondaryText: "#c4ceda",
      mutedText: "#8d9aaa",
      primary: "#2f80ed",
      disabled: "#5f6f83"
    };
  }

  return {
    background: "#f5f7fb",
    surface: "#ffffff",
    text: "#17202a",
    secondaryText: "#4d5b6a",
    mutedText: "#7d8b9b",
    primary: "#1769e0",
    disabled: "#8da9cf"
  };
}

function formatDate(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "medium"
  }).format(new Date(value));
}

const styles = StyleSheet.create({
  centeredContainer: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center"
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24
  },
  title: {
    fontSize: 30,
    fontWeight: "700"
  },
  subtitle: {
    fontSize: 15,
    marginTop: 4
  },
  themeControl: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8
  },
  themeText: {
    fontSize: 14,
    fontWeight: "600"
  },
  captureButton: {
    alignItems: "center",
    borderRadius: 8,
    justifyContent: "center",
    marginBottom: 18,
    minHeight: 52,
    paddingHorizontal: 16
  },
  captureButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700"
  },
  list: {
    paddingBottom: 24
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: "center",
    paddingBottom: 80
  },
  emptyText: {
    fontSize: 16,
    textAlign: "center"
  },
  locationItem: {
    borderRadius: 8,
    marginBottom: 12,
    padding: 16
  },
  locationTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 8
  },
  locationText: {
    fontSize: 15,
    marginBottom: 4
  },
  dateText: {
    fontSize: 13,
    marginTop: 8
  }
});
