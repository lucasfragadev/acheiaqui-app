import { useCallback, useEffect, useState } from "react";
import { useFeedback } from "../contexts/FeedbackContext";
import { Search, Plus, Trash2, User, Building2, AlertCircle } from "lucide-react";
import { getSafePublicImageUrl } from "../lib/publicImages";
import { useAuth } from "../contexts/AuthContext";
import {
  desvincularProprietario as desvincularProprietarioPorId,
  getComerciosComProprietarios,
  getUsuariosAtivos,
  isProprietario,
  vincularProprietario as vincularProprietarioAoComercio,
} from "../services/proprietariosService";
import type { Comercio } from "../types/database";

interface Usuario {
  id: string;
  nome: string;
  email: string;
  created_at: string;
}

interface ComercioComProprietario extends Comercio {
  business_owners?: Array<{
    id: string;
    user_id: string;
    usuarios: Usuario;
    linked_at: string;
  }>;
}

export function ProprietariosPanel() {
  const feedback = useFeedback();
  const { usuario } = useAuth();
  const [comercios, setComercios] = useState<ComercioComProprietario[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [showVincularModal, setShowVincularModal] = useState(false);
  const [selectedComercio, setSelectedComercio] =
    useState<ComercioComProprietario | null>(null);
  const [selectedUsuario, setSelectedUsuario] = useState<string>("");
  const [vinculando, setVinculando] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      
      // Active users: the options of the linking modal
      const [comerciosData, usuariosData] = await Promise.all([
        getComerciosComProprietarios(),
        getUsuariosAtivos(),
      ]);

      setComercios(comerciosData as ComercioComProprietario[]);
      setUsuarios(usuariosData);
    } catch (error) {
      console.error("Erro ao carregar dados:", error);
      feedback.error("Erro ao carregar dados");
    } finally {
      setLoading(false);
    }
  }, [feedback]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const vincularProprietario = async () => {
    if (!selectedComercio || !selectedUsuario) return;

    try {
      setVinculando(true);

      if (await isProprietario(selectedComercio.id, selectedUsuario)) {
        feedback.error("Este usuário já é proprietário deste comércio!");
        return;
      }

      if (!usuario) {
        feedback.error("Usuário autenticado não encontrado.");
        return;
      }

      await vincularProprietarioAoComercio({
        businessId: selectedComercio.id,
        userId: selectedUsuario,
        linkedBy: usuario.id,
      });

      feedback.success("Proprietário vinculado com sucesso!");
      setShowVincularModal(false);
      setSelectedComercio(null);
      setSelectedUsuario("");
      fetchData(); // Recarregar dados
    } catch (error) {
      console.error("Erro ao vincular proprietário:", error);
      feedback.error("Erro ao vincular proprietário");
    } finally {
      setVinculando(false);
    }
  };

  const desvincularProprietario = async (businessOwnerId: string, nomeComercio: string, nomeUsuario: string) => {
    const confirmado = await feedback.confirm({
      title: "Desvincular proprietário",
      description: `Tem certeza que deseja desvincular ${nomeUsuario} de ${nomeComercio}?`,
      confirmLabel: "Desvincular",
    });
    if (!confirmado) return;

    try {
      await desvincularProprietarioPorId(businessOwnerId);

      feedback.success("Proprietário desvinculado com sucesso!");
      fetchData(); // Recarregar dados
    } catch (error) {
      console.error("Erro ao desvincular proprietário:", error);
      feedback.error("Erro ao desvincular proprietário");
    }
  };

  const filteredComercios = comercios.filter(comercio =>
    comercio.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
    comercio.categoria.toLowerCase().includes(searchTerm.toLowerCase()) ||
    comercio.business_owners?.some(owner => 
      owner.usuarios.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
      owner.usuarios.email.toLowerCase().includes(searchTerm.toLowerCase())
    )
  );

  const usuariosDisponiveis = usuarios.filter(usuario => 
    !selectedComercio?.business_owners?.some(owner => owner.user_id === usuario.id)
  );

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-content-primary flex items-center gap-2">
        <Building2 className="w-6 h-6 text-gold-base" />
        Proprietários de Comércios
      </h2>

      {/* Search */}
      <div className="flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-content-muted w-4 h-4" />
          <input
            type="text"
            placeholder="Buscar por comércio, proprietário ou e-mail..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-brand-shadow border border-gold-subtle/30 rounded-lg text-content-primary placeholder-content-muted focus:border-gold-base focus:ring-1 focus:ring-gold-base/50 transition-colors"
          />
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="bg-brand-shadow/60 backdrop-blur-sm rounded-lg p-8 text-center border border-gold-subtle shadow-brand-lg">
          <div className="w-8 h-8 border-4 border-gold-base border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-content-muted">Carregando dados...</p>
        </div>
      ) : (
        <div className="bg-brand-shadow/60 backdrop-blur-sm rounded-lg overflow-hidden border border-gold-subtle shadow-brand-lg">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-brand-shadow border-b border-gold-subtle">
                <tr>
                  <th className="px-4 py-3 text-left text-content-primary font-medium">
                    Comércio
                  </th>
                  <th className="px-4 py-3 text-left text-content-primary font-medium">
                    Proprietário
                  </th>
                  <th className="px-4 py-3 text-center text-content-primary font-medium">
                    Vinculado em
                  </th>
                  <th className="px-4 py-3 text-center text-content-primary font-medium">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold-subtle/30">
                {filteredComercios.map((comercio) => {
                  const proprietarios = comercio.business_owners || [];
                  const comercioImageUrl = getSafePublicImageUrl(
                    comercio.imagem_url,
                    "comercios",
                  );
                  
                  if (proprietarios.length === 0) {
                    // Business without an owner
                    return (
                      <tr key={comercio.id} className="hover:bg-brand-shadow/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {comercioImageUrl ? (
                              <img
                                src={comercioImageUrl}
                                alt={comercio.nome}
                                className="w-10 h-10 object-cover rounded-lg border border-gold-subtle/30"
                              />
                            ) : (
                              <div className="w-10 h-10 bg-gold-gradient rounded-lg flex items-center justify-center">
                                <span className="text-brand-shadow font-bold text-sm">
                                  {comercio.nome.charAt(0)}
                                </span>
                              </div>
                            )}
                            <div>
                              <p className="text-content-primary font-medium">{comercio.nome}</p>
                              <p className="text-content-muted text-sm">{comercio.categoria}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 text-gold-deep">
                            <AlertCircle className="w-4 h-4" />
                            <span className="text-sm">Sem proprietário</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="text-content-muted text-sm">-</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center">
                            <button
                              onClick={() => {
                                setSelectedComercio(comercio);
                                setShowVincularModal(true);
                              }}
                              className="flex items-center gap-1 px-3 py-1 bg-gold-base/20 hover:bg-gold-base/30 text-gold-base text-sm rounded-lg transition-colors border border-gold-base/30"
                            >
                              <Plus className="w-3 h-3" />
                              Vincular
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  // Business with owner(s)
                  return proprietarios.map((owner, index) => (
                    <tr key={`${comercio.id}-${owner.id}`} className="hover:bg-brand-shadow/30 transition-colors">
                      {index === 0 && (
                        <td className="px-4 py-3" rowSpan={proprietarios.length}>
                          <div className="flex items-center gap-3">
                            {comercioImageUrl ? (
                              <img
                                src={comercioImageUrl}
                                alt={comercio.nome}
                                className="w-10 h-10 object-cover rounded-lg border border-gold-subtle/30"
                              />
                            ) : (
                              <div className="w-10 h-10 bg-gold-gradient rounded-lg flex items-center justify-center">
                                <span className="text-brand-shadow font-bold text-sm">
                                  {comercio.nome.charAt(0)}
                                </span>
                              </div>
                            )}
                            <div>
                              <p className="text-content-primary font-medium">{comercio.nome}</p>
                              <p className="text-content-muted text-sm">{comercio.categoria}</p>
                            </div>
                          </div>
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-gold-base/20 rounded-full flex items-center justify-center border border-gold-base/30">
                            <User className="w-4 h-4 text-gold-base" />
                          </div>
                          <div>
                            <p className="text-content-primary font-medium">{owner.usuarios.nome}</p>
                            <p className="text-content-muted text-sm">{owner.usuarios.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-content-muted text-sm">
                          {new Date(owner.linked_at).toLocaleDateString("pt-BR")}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2">
                          {index === 0 && (
                            <button
                              onClick={() => {
                                setSelectedComercio(comercio);
                                setShowVincularModal(true);
                              }}
                              className="flex items-center gap-1 px-2 py-1 bg-gold-base/20 hover:bg-gold-base/30 text-gold-base text-xs rounded transition-colors border border-gold-base/30"
                            >
                              <Plus className="w-3 h-3" />
                              Adicionar
                            </button>
                          )}
                          <button
                            onClick={() => desvincularProprietario(
                              owner.id, 
                              comercio.nome, 
                              owner.usuarios.nome
                            )}
                            className="p-1 text-status-closed hover:text-status-closed/80 hover:bg-status-closed/10 rounded transition-colors"
                            title="Desvincular"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          </div>

          {filteredComercios.length === 0 && (
            <div className="p-8 text-center text-content-muted">
              {searchTerm ? "Nenhum resultado encontrado" : "Nenhum comércio cadastrado"}
            </div>
          )}
        </div>
      )}

      {/* Linking Modal */}
      {showVincularModal && selectedComercio && (
        <div className="fixed inset-0 bg-brand-shadow/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-brand-shadow/90 backdrop-blur-sm rounded-lg w-full max-w-md border border-gold-subtle shadow-brand-lg">
            <div className="p-4 border-b border-gold-subtle/30">
              <h3 className="text-lg font-semibold text-content-primary">
                Vincular Proprietário
              </h3>
              <p className="text-content-muted text-sm mt-1">
                {selectedComercio.nome}
              </p>
            </div>

            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-content-subtitle mb-2">
                  Selecionar Usuário
                </label>
                <select
                  value={selectedUsuario}
                  onChange={(e) => setSelectedUsuario(e.target.value)}
                  className="w-full px-3 py-2 bg-brand-shadow border border-gold-subtle/30 rounded-lg text-content-primary focus:border-gold-base focus:ring-1 focus:ring-gold-base/50 transition-colors"
                >
                  <option value="">Escolha um usuário...</option>
                  {usuariosDisponiveis.map((usuario) => (
                    <option key={usuario.id} value={usuario.id}>
                      {usuario.nome} ({usuario.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => {
                    setShowVincularModal(false);
                    setSelectedComercio(null);
                    setSelectedUsuario("");
                  }}
                  className="flex-1 px-4 py-2 bg-brand-shadow hover:bg-brand-shadow/80 text-content-subtitle rounded-lg transition-colors border border-gold-subtle/30"
                  disabled={vinculando}
                >
                  Cancelar
                </button>
                <button
                  onClick={vincularProprietario}
                  disabled={!selectedUsuario || vinculando}
                  className="flex-1 px-4 py-2 bg-gold-gradient hover:shadow-gold disabled:bg-brand-shadow text-brand-shadow rounded-lg transition-all border border-gold-base"
                >
                  {vinculando ? "Vinculando..." : "Vincular"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
