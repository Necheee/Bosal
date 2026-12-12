import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Plus, Edit2, Trash2, Archive, ArchiveRestore, X as CloseIcon, Upload } from 'lucide-react';
import api from '../../api/axios';
import { toast } from '../../store/toastStore';
import useMenuStore from '../../store/menuStore';
import { compressImageFile } from '../../utils/compressImage';

const AdminMenu = () => {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusTab, setStatusTab] = useState('active'); // 'active' | 'archived' | 'all'
  const [loading, setLoading] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    category: '',
    price: '',
    description: '',
    image: '',
    isFeatured: false,
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const fetchMenu = async () => {
    try {
      setLoading(true);
      const [menuRes, catRes] = await Promise.all([
        api.get('/menu/admin'),
        api.get('/menu/categories'),
      ]);
      setItems(menuRes.data || []);
      setCategories(catRes.data || []);
    } catch (err) {
      console.error('Failed to load menu data:', err);
      toast.error('Could not load menu items.', 'Load Failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMenu();
  }, []);

  const syncStorefrontCache = () => {
    useMenuStore.getState().fetchMenuData(true);
  };

  const openAddModal = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      category: categories[0]?._id || '',
      price: '',
      description: '',
      image: '',
      isFeatured: false,
    });
    setImageFile(null);
    setPreviewUrl('');
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      category: item.category?._id || item.category || '',
      price: item.price,
      description: item.description,
      image: item.imageUrl || item.image || '',
      isFeatured: Boolean(item.isFeatured),
    });
    setImageFile(null);
    setPreviewUrl(item.imageUrl || item.image || '');
    setIsModalOpen(true);
  };

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const compressed = await compressImageFile(file);
      setImageFile(compressed);
      setPreviewUrl(URL.createObjectURL(compressed));
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      let finalImageUrl = formData.image;

      if (imageFile) {
        const uploadData = new FormData();
        uploadData.append('image', imageFile);
        const uploadRes = await api.post('/upload', uploadData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        finalImageUrl = uploadRes.data.imageUrl;
      }

      const payload = {
        name: formData.name,
        category: formData.category,
        price: Number(formData.price),
        description: formData.description,
        imageUrl: finalImageUrl,
        image: finalImageUrl,
        isFeatured: formData.isFeatured,
      };

      if (editingItem) {
        await api.put(`/menu/${editingItem._id}`, payload);
        toast.success(`"${formData.name}" has been updated.`, 'Dish Updated');
      } else {
        await api.post('/menu', payload);
        toast.success(`"${formData.name}" has been added to the menu.`, 'Dish Added');
      }

      await fetchMenu();
      syncStorefrontCache();
      setIsModalOpen(false);
    } catch (error) {
      console.error('Save failed:', error);
      const msg = error.response?.data?.message || 'Failed to save menu item. Please try again.';
      toast.error(msg, 'Error Saving Dish');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleArchive = async (item) => {
    const willArchive = item.isAvailable !== false;
    try {
      await api.patch(`/menu/${item._id}/archive`, { isAvailable: !willArchive });
      await fetchMenu();
      syncStorefrontCache();
      if (willArchive) {
        toast.info(`"${item.name}" has been archived and hidden from customers.`, 'Dish Archived');
      } else {
        toast.success(`"${item.name}" has been restored to the live menu.`, 'Dish Restored');
      }
    } catch (error) {
      console.error('Archive toggle failed:', error);
      toast.error(error.response?.data?.message || 'Could not update archive status.', 'Action Failed');
    }
  };

  const handleDelete = async (id, name) => {
    if (window.confirm(`Permanently delete "${name}"? If you only want to hide it temporarily, use Archive instead.`)) {
      try {
        await api.delete(`/menu/${id}`);
        await fetchMenu();
        syncStorefrontCache();
        toast.success(`"${name}" was permanently deleted.`, 'Dish Deleted');
      } catch (error) {
        console.error('Delete failed:', error);
        toast.error(error.response?.data?.message || 'Failed to delete item.', 'Delete Failed');
      }
    }
  };

  const activeCount = items.filter((i) => i.isAvailable !== false).length;
  const archivedCount = items.filter((i) => i.isAvailable === false).length;

  const filteredItems = items.filter((item) => {
    const isItemActive = item.isAvailable !== false;
    const matchesTab =
      statusTab === 'all' ||
      (statusTab === 'active' && isItemActive) ||
      (statusTab === 'archived' && !isItemActive);

    const catName = item.category?.name || '';
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      catName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description || '').toLowerCase().includes(searchQuery.toLowerCase());

    return matchesTab && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search dishes, categories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green"
          />
        </div>
        <button
          onClick={openAddModal}
          className="flex items-center gap-2 px-6 py-2 bg-bosal-deep-green text-bosal-beige rounded-xl font-bold hover:bg-bosal-bright-green transition-colors w-full sm:w-auto justify-center shadow-md"
        >
          <Plus className="w-5 h-5" /> Add New Item
        </button>
      </div>

      {/* Active / Archived Filter Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { key: 'active', label: `Active (${activeCount})` },
          { key: 'archived', label: `Archived (${archivedCount})` },
          { key: 'all', label: `All (${items.length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setStatusTab(tab.key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              statusTab === tab.key
                ? 'bg-bosal-deep-green text-bosal-beige shadow-sm'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Menu Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead>
              <tr className="text-gray-400 text-sm border-b border-gray-100 bg-gray-50">
                <th className="p-4 font-medium w-16">Image</th>
                <th className="p-4 font-medium">Name</th>
                <th className="p-4 font-medium">Category</th>
                <th className="p-4 font-medium">Price</th>
                <th className="p-4 font-medium">Status</th>
                <th className="p-4 font-medium">Featured</th>
                <th className="p-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {loading ? (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-gray-400">Loading menu items...</td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-gray-500">
                    {statusTab === 'archived' ? 'No archived menu items.' : 'No menu items found.'}
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isActive = item.isAvailable !== false;
                  return (
                    <tr
                      key={item._id}
                      className={`border-b border-gray-50 hover:bg-gray-50 transition-colors ${
                        !isActive ? 'opacity-70 bg-gray-50/50' : ''
                      }`}
                    >
                      <td className="p-4">
                        <img
                          src={item.imageUrl || item.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=100'}
                          alt={item.name}
                          className="w-12 h-12 rounded-lg object-cover border border-gray-100"
                        />
                      </td>
                      <td className="p-4 font-medium text-gray-700">
                        <p className="font-bold text-bosal-deep-green">{item.name}</p>
                        <p className="text-xs text-gray-400 truncate w-48">{item.description}</p>
                      </td>
                      <td className="p-4">
                        <span className="capitalize px-3 py-1 bg-bosal-beige/60 text-bosal-deep-green font-medium rounded-full text-xs">
                          {item.category?.name || 'General'}
                        </span>
                      </td>
                      <td className="p-4 font-bold text-bosal-deep-green">₦{item.price?.toLocaleString()}</td>
                      <td className="p-4">
                        {isActive ? (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active
                          </span>
                        ) : (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-600 border border-gray-200">
                            Archived
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        {item.isFeatured ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            ★ Signature
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">Regular</span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit Item"
                            onClick={() => openEditModal(item)}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            className={`p-2 rounded-lg transition-colors ${
                              isActive
                                ? 'text-gray-400 hover:text-amber-600 hover:bg-amber-50'
                                : 'text-emerald-600 hover:bg-emerald-50'
                            }`}
                            title={isActive ? 'Archive Item (Hide from Menu)' : 'Restore Item to Menu'}
                            onClick={() => handleToggleArchive(item)}
                          >
                            {isActive ? <Archive className="w-4 h-4" /> : <ArchiveRestore className="w-4 h-4" />}
                          </button>
                          <button
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Permanently Delete Item"
                            onClick={() => handleDelete(item._id, item.name)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Add / Edit Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-bosal-deep-green/50 backdrop-blur-sm"
              onClick={() => setIsModalOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden z-10 max-h-[90vh] flex flex-col"
            >
              <div className="flex justify-between items-center p-6 border-b border-gray-100">
                <h3 className="text-xl font-bold text-bosal-deep-green">
                  {editingItem ? 'Edit Menu Item' : 'Add New Menu Item'}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-bosal-deep-green">
                  <CloseIcon className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="p-6 space-y-4 overflow-y-auto">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Item Name</label>
                  <input
                    required
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green"
                    placeholder="e.g. Smoky Jollof Rice"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Price (₦)</label>
                    <input
                      required
                      type="number"
                      min="0"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green"
                      placeholder="3500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                    <select
                      required
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green bg-white"
                    >
                      {categories.map((cat) => (
                        <option key={cat._id} value={cat._id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    required
                    rows="3"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bosal-bright-green resize-none"
                    placeholder="Brief description of the dish..."
                  />
                </div>

                <div className="flex items-center gap-3 p-3 bg-bosal-beige/30 rounded-xl border border-bosal-deep-green/10">
                  <input
                    type="checkbox"
                    id="isFeatured"
                    checked={formData.isFeatured}
                    onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                    className="w-4 h-4 text-bosal-deep-green rounded focus:ring-bosal-bright-green"
                  />
                  <label htmlFor="isFeatured" className="text-sm font-medium text-bosal-deep-green cursor-pointer">
                    Feature on Home Page ("Signature Plates")
                  </label>
                </div>

                <div className="space-y-3">
                  <label className="block text-sm font-medium text-gray-700">Dish Picture</label>

                  {previewUrl ? (
                    <div className="relative w-full h-40 rounded-xl overflow-hidden border border-gray-200">
                      <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewUrl('');
                          setImageFile(null);
                          setFormData({ ...formData, image: '' });
                        }}
                        className="absolute top-2 right-2 bg-white/90 p-1.5 rounded-full text-red-500 hover:bg-white shadow-md transition-colors"
                      >
                        <CloseIcon className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-300 border-dashed rounded-xl cursor-pointer bg-gray-50 hover:bg-gray-100 transition-colors">
                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                          <Upload className="w-8 h-8 text-gray-400 mb-2" />
                          <p className="text-sm text-gray-500">
                            <span className="font-semibold text-bosal-deep-green">Click to upload</span> an image from your device
                          </p>
                          <p className="text-xs text-gray-400 mt-1">PNG, JPG, WEBP — large images are automatically compressed</p>
                        </div>
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={handleImageChange}
                        />
                      </label>
                    </div>
                  )}
                </div>

                <div className="pt-4 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    disabled={isSaving}
                    className="flex-1 px-4 py-2 border border-gray-200 text-gray-600 rounded-xl font-bold hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex-1 px-4 py-2 bg-bosal-deep-green text-bosal-beige rounded-xl font-bold hover:bg-bosal-bright-green transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isSaving ? (
                      <>
                        <div className="w-4 h-4 border-2 border-bosal-beige border-t-transparent rounded-full animate-spin"></div>
                        Saving...
                      </>
                    ) : editingItem ? (
                      'Save Changes'
                    ) : (
                      'Add Item'
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminMenu;
