/**
 * System navigation must stay visible on every screen — the OS back/home/
 * recents buttons are the user's always-available way out. This pins that
 * the controller asserts "visible" (Android) and never "hidden".
 */

import React from "react";
import { render } from "@testing-library/react-native";
import { NavigationBar } from "expo-navigation-bar";

import { Platform } from "react-native";

import { SystemNavigationBarController } from "./SystemNavigationBarController";

Object.defineProperty(Platform, "OS", { value: "android" });

jest.mock("expo-navigation-bar", () => {
  const Component = () => null;
  Component.setStyle = jest.fn();
  Component.setHidden = jest.fn();
  return {
    NavigationBar: Component,
  };
});

it("asserts the Android system navigation bar is visible", async () => {
  render(<SystemNavigationBarController />);
  expect(NavigationBar.setHidden).toHaveBeenCalledWith(false);
  expect(NavigationBar.setHidden).not.toHaveBeenCalledWith(true);
});
