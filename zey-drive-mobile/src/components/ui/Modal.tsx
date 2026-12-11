import { Modal as RNModal, View, type ModalProps as RNModalProps } from "react-native";

interface ModalProps extends RNModalProps {
  children: React.ReactNode;
}

export function Modal({ children, ...props }: ModalProps) {
  return (
    <RNModal {...props}>
      <View>{children}</View>
    </RNModal>
  );
}
