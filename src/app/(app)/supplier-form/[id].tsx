import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Loaded } from '@/features/Loaded';
import { useSuppliers } from '@/features/queries';
import { SupplierForm } from '@/features/SupplierForm';
import { Header, Screen } from '@/ui';

/** "/supplier-form/new" or "/supplier-form/7". */
export default function SupplierFormScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const suppliers = useSuppliers();
  return (
    <Screen header={<Header title={t(id === 'new' ? 'suppliers.new' : 'suppliers.editTitle')} fallback="/suppliers" />}>
      {id === 'new' ? (
        <SupplierForm />
      ) : (
        <Loaded query={suppliers}>
          {(all) => {
            const supplier = all.find((s) => s.id === Number(id));
            return supplier && <SupplierForm supplier={supplier} />;
          }}
        </Loaded>
      )}
    </Screen>
  );
}
